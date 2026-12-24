import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import { HELLO_STEP, type HelloParts, runHello } from "../../src/agent/hello.ts";
import { type Timeline, timelineOf } from "../../src/agent/timeline.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { RunRecorder } from "../../src/database/recorder.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { LocalServer, replyWith, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";

/**
 * Everything a run leaves carries its time as UTC to the millisecond, so an evaluation can rebuild
 * the run's timeline from its key alone (plans/11-checkpointer.md, "Time on every record").
 */

const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
const REQUEST = { instructions: "Answer plainly and briefly.", input: "Say hello to Jane." };
const GUARD = "stand-in-guard";
const UTC_TO_THE_MILLISECOND = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const AS_STORED_IN_UTC = `to_char($COLUMN at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

let databaseUrl: string;
let database: Database;
let checkpointer: Checkpointer;
let logFolder: string;
let server: LocalServer;
let parts: HelloParts;
let runKey: string;
let timeline: Timeline;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
  database = await Database.connect(databaseUrl, failOnConnectionLost);
  await applyMigrations(database);
  checkpointer = await checkpointerFor(database);
});

afterAll(async () => {
  await database.close();
});

beforeEach(async () => {
  logFolder = mkdtempSync(join(tmpdir(), "raphie-timeline-"));
  // A 503 first, so the step holds two calls and the time between them.
  server = await LocalServer.answering(UNAVAILABLE, HELLO);
  const { handler } = handlerAgainst(server, logFolder);
  const guards = [{ name: GUARD, judge: async () => ({ approved: true }) }];
  parts = { handler, recorder: new RunRecorder(database, []), checkpointer, guards };
  runKey = randomUUID();
  await runHello({ runKey, request: REQUEST }, parts);
  timeline = await timelineOf(runKey, parts);
});

afterEach(async () => {
  await server.close();
  rmSync(logFolder, { recursive: true });
});

/** A time column, as Postgres holds it, to the microsecond, so a lost millisecond would show. */
async function storedTimes(table: string, column: string, where: string): Promise<string[]> {
  const shown = AS_STORED_IN_UTC.replace("$COLUMN", column);
  const rows = await runQuery(databaseUrl, `select ${shown} as at from ${table} where ${where}`, [
    runKey,
  ]);
  return rows.map((row) => String(row.at));
}

describe("a run's timeline", () => {
  test("every checkpoint carries the UTC time it was made, to the millisecond", async () => {
    const rows = await runQuery(
      databaseUrl,
      "select checkpoint->>'ts' as at from checkpoints where thread_id = $1",
      [runKey],
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(String(row.at)).toMatch(UTC_TO_THE_MILLISECOND);
  });

  test.each([
    ["pipeline_runs", "started_at"],
    ["pipeline_runs", "finished_at"],
    ["api_responses", "sent_at"],
    ["api_responses", "answered_at"],
  ])("%s.%s is kept to the millisecond, with nothing finer", async (table, column) => {
    const times = await storedTimes(table, column, "run_key = $1");
    expect(times.length).toBeGreaterThan(0);
    for (const time of times) expect(time).toMatch(/\.\d{3}000Z$/);
  });

  test("names each step in order, from the run's start to its end", () => {
    expect(timeline.steps.map((step) => step.name)).toEqual([
      "starting",
      "__start__",
      HELLO_STEP,
      GUARD,
      "finishing",
    ]);
  });

  test("gives each step a duration, and the durations add up to the run's", () => {
    const run = timeline.finishedAt.getTime() - timeline.startedAt.getTime();
    const steps = timeline.steps.map((step) => step.durationMs);
    for (const each of steps) expect(each).toBeGreaterThanOrEqual(0);
    expect(steps.reduce((sum, each) => sum + each, 0)).toBe(run);
  });

  test("places each call inside the step that made it, in the order they were sent", () => {
    const hello = timeline.steps.find((step) => step.name === HELLO_STEP);
    expect(timeline.calls.map((call) => call.attempt)).toEqual([1, 2]);
    for (const call of timeline.calls) {
      expect(call.step).toBe(HELLO_STEP);
      expect(call.sentAt.getTime()).toBeGreaterThanOrEqual(hello?.startedAt.getTime() ?? Infinity);
      expect(call.answeredAt.getTime()).toBeLessThanOrEqual(hello?.endedAt.getTime() ?? -Infinity);
    }
  });
});
