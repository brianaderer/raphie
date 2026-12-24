import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { START } from "@langchain/langgraph";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { THE_INPUT } from "../../src/agent/checkpointed-run.ts";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import {
  type Guard,
  type HelloParts,
  helloAnswerOf,
  helloHistory,
  helloStoppedAt,
  resumeHello,
  runHello,
} from "../../src/agent/hello.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { RunKeyTakenError, RunRecorder } from "../../src/database/recorder.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServer, replyWith, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst, TEST_KEY } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";

const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const REQUEST = { instructions: "Answer plainly and briefly.", input: "Say hello to Jane." };
const APPROVED = { approved: true };

let databaseUrl: string;
let database: Database;
let checkpointer: Checkpointer;
let logFolder: string;
let server: LocalServer;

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
  logFolder = mkdtempSync(join(tmpdir(), "raphie-checkpointer-"));
  server = await LocalServer.answering(HELLO, HELLO);
});

afterEach(async () => {
  await server.close();
  rmSync(logFolder, { recursive: true });
});

function partsWith(guards: Guard[] = []): HelloParts {
  const { handler } = handlerAgainst(server, logFolder);
  return { handler, recorder: new RunRecorder(database, []), checkpointer, guards };
}

/** A stand-in for a guard (plans/12-guards.md is not built): approves, or fails its first time. */
function guardThat(judge: Guard["judge"], name = "stand-in-guard"): Guard {
  return { name, judge };
}

function failingOnce(): Guard {
  let hasFailed = false;
  return guardThat(async () => {
    if (hasFailed) return APPROVED;
    hasFailed = true;
    throw new Error("the guard could not reach its verdict");
  });
}

async function ran(runKey: string, parts: HelloParts) {
  return runHello({ runKey, request: REQUEST }, parts);
}

describe("a checkpointed run", () => {
  test("has a checkpoint after each step, in order, under its key", async () => {
    const runKey = randomUUID();
    const parts = partsWith([guardThat(async () => APPROVED)]);
    await ran(runKey, parts);
    const steps = (await helloHistory(runKey, parts)).map((checkpoint) => checkpoint.after);
    expect(steps).toEqual([THE_INPUT, START, "hello", "stand-in-guard"]);
  });

  test("stopped by a failing second step, then resumed, does not repeat the first", async () => {
    const runKey = randomUUID();
    const parts = partsWith([failingOnce()]);
    await expect(ran(runKey, parts)).rejects.toThrow("could not reach its verdict");
    const answer = await resumeHello({ runKey }, parts);
    expect(answer.text).toBe("Hello Jane.");
    expect(server.received).toHaveLength(1);
  });

  test("once finished, resumed, returns the saved answer and calls nothing", async () => {
    const runKey = randomUUID();
    const first = await ran(runKey, partsWith());
    const again = await resumeHello({ runKey }, partsWith());
    expect(again).toEqual(first);
    expect(server.received).toHaveLength(1);
  });

  test("once finished, resumed, leaves the run's record as it was", async () => {
    const runKey = randomUUID();
    await ran(runKey, partsWith());
    const query = "select status, started_at, finished_at from pipeline_runs where run_key = $1";
    const before = await runQuery(databaseUrl, query, [runKey]);
    await resumeHello({ runKey }, partsWith());
    expect(await runQuery(databaseUrl, query, [runKey])).toEqual(before);
  });

  test("started again under a key a run already has, is refused and calls nothing: a run is continued only by a resume", async () => {
    const runKey = randomUUID();
    await ran(runKey, partsWith());
    expect(await failureOf(ran(runKey, partsWith()))).toBeInstanceOf(RunKeyTakenError);
    expect(server.received).toHaveLength(1);
  });

  test("does not see the state of a run under another key", async () => {
    await ran(randomUUID(), partsWith());
    await ran(randomUUID(), partsWith());
    expect(server.received).toHaveLength(2);
  });

  test("keeps a guard's verdict in the checkpoint after the guard", async () => {
    const runKey = randomUUID();
    const parts = partsWith([guardThat(async () => APPROVED)]);
    await ran(runKey, parts);
    const afterTheGuard = (await helloHistory(runKey, parts)).at(-1);
    expect(afterTheGuard?.values.verdicts).toEqual({ "stand-in-guard": APPROVED });
  });

  test("a run resumed after a failure is recorded as succeeded", async () => {
    const runKey = randomUUID();
    const parts = partsWith([failingOnce()]);
    await ran(runKey, parts).catch(() => undefined);
    await resumeHello({ runKey }, parts);
    const [run] = await runQuery(
      databaseUrl,
      "select status from pipeline_runs where run_key = $1",
      [runKey],
    );
    expect(run).toEqual({ status: "succeeded" });
  });

  test("no checkpoint holds the model's key", async () => {
    const runKey = randomUUID();
    await ran(runKey, partsWith([guardThat(async () => APPROVED)]));
    const [saved] = await runQuery(
      databaseUrl,
      `select (select string_agg(checkpoint::text || metadata::text, '') from checkpoints where thread_id = $1)
         || coalesce((select string_agg(encode(blob, 'escape'), '') from checkpoint_blobs where thread_id = $1), '')
         || coalesce((select string_agg(encode(blob, 'escape'), '') from checkpoint_writes where thread_id = $1), '')
         as everything`,
      [runKey],
    );
    expect(String(saved?.everything)).toContain("Hello Jane.");
    expect(String(saved?.everything)).not.toContain(TEST_KEY);
  });
});

describe("a checkpointed run, read with the checkpointer alone", () => {
  test("once finished, answers with its saved text", async () => {
    const runKey = randomUUID();
    await ran(runKey, partsWith());
    expect(await helloAnswerOf(runKey, { checkpointer })).toBe("Hello Jane.");
  });

  test("once failed, names the step it stopped at", async () => {
    await server.close();
    server = await LocalServer.answering(replyWith(503, { error: { message: "overloaded" } }));
    const runKey = randomUUID();
    await ran(runKey, partsWith()).catch(() => undefined);
    expect(await helloStoppedAt(runKey, { checkpointer })).toBe("hello");
  });

  test("gives the history without the parts that make a call", async () => {
    const runKey = randomUUID();
    await ran(runKey, partsWith());
    const steps = (await helloHistory(runKey, { checkpointer })).map((saved) => saved.after);
    expect(steps).toEqual([THE_INPUT, START, "hello"]);
  });
});
