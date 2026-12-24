import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { recordedPrompts, resultOf } from "../../src/database/recorded-prompts.ts";
import { RunNotFoundError, RunRecorder } from "../../src/database/recorder.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { failureOf } from "../support/failure-of.ts";

/**
 * The viewer's two queries (plans/13-email-viewer.md): the recorded prompts, newest first, and
 * one run's result by its key. Read against the real Postgres, with rows written as the
 * recorder writes them and, for emails, which no command writes yet, as the table holds them.
 */

const PROMPT = { instructions: "Answer plainly and briefly.", input: "Say hello to Jane." };
// Spaces at both ends, a Windows line end, a blank line, letters outside ASCII and a last line
// end: everything a reflow or a trim would change.
const AWKWARD_BODY = "  Hi Jane,\r\n\nThe café's queue — gone.\n\nRaphie  \n";
const AN_EMAIL = {
  recipient_name: "Jane",
  company_name: "Acme",
  tone: "warm",
  company_description: "A bakery with a long phone queue.",
};

let url: string;
let database: Database;
let recorder: RunRecorder;

beforeEach(async () => {
  url = await createTestDatabase();
  database = await Database.connect(url, failOnConnectionLost);
  await applyMigrations(database);
  recorder = new RunRecorder(database, []);
});

afterEach(async () => {
  await database.close();
});

async function runStartedAt(startedAt: string, graph = "hello"): Promise<string> {
  const runKey = randomUUID();
  await runQuery(
    url,
    "insert into pipeline_runs (run_key, graph, status, input, started_at) values ($1, $2, 'started', $3, $4)",
    [runKey, graph, JSON.stringify(PROMPT), startedAt],
  );
  return runKey;
}

async function emailWritten(runKey: string, body: string): Promise<void> {
  await runQuery(
    url,
    `insert into emails (run_key, recipient_name, company_name, tone, company_description,
       hints_used, body, word_count, provider, model)
     values ($1, $2, $3, $4, $5, false, $6, 7, 'openai', 'gpt-5.5')`,
    [
      runKey,
      AN_EMAIL.recipient_name,
      AN_EMAIL.company_name,
      AN_EMAIL.tone,
      AN_EMAIL.company_description,
      body,
    ],
  );
}

describe("the recorded prompts", () => {
  test("are none when nothing has been recorded", async () => {
    expect(await recordedPrompts(database)).toEqual([]);
  });

  test("hold every run, newest first", async () => {
    const oldest = await runStartedAt("2026-12-23T10:00:00.001Z");
    const newest = await runStartedAt("2026-12-23T10:00:00.003Z");
    const between = await runStartedAt("2026-12-23T10:00:00.002Z");
    const keys = (await recordedPrompts(database)).map((prompt) => prompt.runKey);
    expect(keys).toEqual([newest, between, oldest]);
  });

  test("each carry what the run was asked, the graph that ran it, when, to the millisecond, and its state", async () => {
    const runKey = await runStartedAt("2026-12-23T10:00:00.007Z", "email");
    await recorder.failRun(runKey, "the model was unavailable");
    expect(await recordedPrompts(database)).toEqual([
      {
        runKey,
        graph: "email",
        askedAt: new Date("2026-12-23T10:00:00.007Z"),
        state: "failed",
        input: PROMPT,
      },
    ]);
  });

  test("name a run that has not ended unfinished, and one that ended well succeeded", async () => {
    const unfinished = await runStartedAt("2026-12-23T10:00:00.001Z");
    const succeeded = await runStartedAt("2026-12-23T10:00:00.002Z");
    await recorder.finishRun(succeeded);
    const states = Object.fromEntries(
      (await recordedPrompts(database)).map((prompt) => [prompt.runKey, prompt.state]),
    );
    expect(states).toEqual({ [unfinished]: "unfinished", [succeeded]: "succeeded" });
  });
});

describe("a run's result", () => {
  test("is its email's body, byte for byte, with the inputs it was written from", async () => {
    const runKey = await runStartedAt("2026-12-23T10:00:00.001Z");
    await recorder.finishRun(runKey);
    await emailWritten(runKey, AWKWARD_BODY);
    const result = await resultOf(database, runKey);
    expect(result.outcome).toEqual({
      kind: "email",
      body: AWKWARD_BODY,
      recipientName: "Jane",
      companyName: "Acme",
      tone: "warm",
      companyDescription: AN_EMAIL.company_description,
    });
    expect(result.prompt.runKey).toBe(runKey);
  });

  test("of a run that wrote two emails, is the one written last", async () => {
    const runKey = await runStartedAt("2026-12-23T10:00:00.001Z");
    await recorder.finishRun(runKey);
    await emailWritten(runKey, "the first");
    await emailWritten(runKey, "the second");
    expect((await resultOf(database, runKey)).outcome).toMatchObject({ body: "the second" });
  });

  test("of a run that succeeded and wrote no email, says so", async () => {
    const runKey = await runStartedAt("2026-12-23T10:00:00.001Z");
    await recorder.finishRun(runKey);
    expect((await resultOf(database, runKey)).outcome).toEqual({ kind: "no email" });
  });

  test("of a failed run, is its error", async () => {
    const runKey = await runStartedAt("2026-12-23T10:00:00.001Z");
    await recorder.failRun(runKey, "No usable answer after 3 attempts");
    expect((await resultOf(database, runKey)).outcome).toEqual({
      kind: "failed",
      failure: "No usable answer after 3 attempts",
    });
  });

  test("of a run that has not ended, says it is unfinished", async () => {
    const runKey = await runStartedAt("2026-12-23T10:00:00.001Z");
    expect((await resultOf(database, runKey)).outcome).toEqual({ kind: "unfinished" });
  });

  test("of a key no run has, is an error naming the key", async () => {
    const unknown = randomUUID();
    const failure = await failureOf(resultOf(database, unknown));
    expect(failure).toBeInstanceOf(RunNotFoundError);
    expect(String(failure)).toContain(unknown);
  });
});
