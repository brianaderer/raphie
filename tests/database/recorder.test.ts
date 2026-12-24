import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import {
  RunKeyTakenError,
  RunNotFoundError,
  RunRecorder,
  type StoredResponse,
  UnknownRunError,
} from "../../src/database/recorder.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { failureOf } from "../support/failure-of.ts";

const KEY = "sk-test-key-that-must-not-be-stored";

let url: string;
let database: Database;
let recorder: RunRecorder;

beforeAll(async () => {
  url = await createTestDatabase();
  database = await Database.connect(url, failOnConnectionLost);
  await applyMigrations(database);
  recorder = new RunRecorder(database, [KEY]);
});

afterAll(async () => {
  await database.close();
});

function aResponse(runKey: string, more: Partial<StoredResponse> = {}): StoredResponse {
  return {
    runKey,
    step: "hello",
    service: "openai gpt-5.5",
    requestKey: randomUUID(),
    attempt: 1,
    request: { instructions: "Answer briefly.", input: "Say hello." },
    status: 200,
    response: { output: [{ content: [{ type: "output_text", text: "Hello." }] }] },
    outcome: "answered",
    durationMs: 123,
    sentAt: new Date("2026-12-23T21:00:00.001Z"),
    answeredAt: new Date("2026-12-23T21:00:00.124Z"),
    ...more,
  };
}

async function aStartedRun(): Promise<string> {
  const runKey = randomUUID();
  await recorder.startRun({ runKey, graph: "hello", input: { prompt: "Say hello." } });
  return runKey;
}

async function everythingStoredFor(runKey: string): Promise<string> {
  return JSON.stringify([
    await runQuery(url, "select * from pipeline_runs where run_key = $1", [runKey]),
    await runQuery(url, "select * from api_responses where run_key = $1", [runKey]),
  ]);
}

// A service may repeat a key back under any name, so the value itself is what is looked for.
describe("the program's own secret, wherever it appears in what is stored", () => {
  test("is not stored in what a run was asked", async () => {
    const runKey = randomUUID();
    await recorder.startRun({
      runKey,
      graph: "hello",
      input: { prompt: `Is ${KEY} a valid key?` },
    });
    expect(await everythingStoredFor(runKey)).toContain("a valid key?");
    expect(await everythingStoredFor(runKey)).not.toContain(KEY);
  });

  test("is not stored in why a run failed", async () => {
    const runKey = await aStartedRun();
    await recorder.failRun(runKey, `Incorrect API key provided: ${KEY}`);
    expect(await everythingStoredFor(runKey)).toContain("Incorrect API key provided");
    expect(await everythingStoredFor(runKey)).not.toContain(KEY);
  });

  test("is not stored in a request or in its answer", async () => {
    const runKey = await aStartedRun();
    await recorder.storeResponse(
      aResponse(runKey, {
        request: { input: `Sent with "${KEY}"` },
        response: { error: { message: `Incorrect API key provided: ${KEY}` } },
      }),
    );
    expect(await everythingStoredFor(runKey)).toContain("Incorrect API key provided");
    expect(await everythingStoredFor(runKey)).not.toContain(KEY);
  });

  test("leaves an attempt that got no answer without one", async () => {
    const runKey = await aStartedRun();
    await recorder.storeResponse(aResponse(runKey, { status: undefined, response: undefined }));
    expect((await recorder.responsesOf(runKey))[0]).not.toHaveProperty("response");
  });
});

describe("a pipeline run", () => {
  test("that was never started cannot be ended: finishing or failing it is refused", async () => {
    await expect(recorder.finishRun(randomUUID())).rejects.toBeInstanceOf(RunNotFoundError);
    await expect(recorder.failRun(randomUUID(), "it broke")).rejects.toBeInstanceOf(
      RunNotFoundError,
    );
  });

  test("once started, is read back as started, with what it was asked", async () => {
    const runKey = await aStartedRun();
    const run = await recorder.runOf(runKey);
    expect(run).toMatchObject({ runKey, status: "started", input: { prompt: "Say hello." } });
    expect(run.finishedAt).toBeNull();
  });

  test("once finished, is marked succeeded with the time it finished", async () => {
    const runKey = await aStartedRun();
    await recorder.finishRun(runKey);
    const run = await recorder.runOf(runKey);
    expect(run.status).toBe("succeeded");
    expect(run.finishedAt).toBeInstanceOf(Date);
  });

  test("once failed, is marked failed with the reason", async () => {
    const runKey = await aStartedRun();
    await recorder.failRun(runKey, "No usable answer after 3 attempt(s).");
    expect(await recorder.runOf(runKey)).toMatchObject({
      status: "failed",
      failure: "No usable answer after 3 attempt(s).",
    });
  });

  test("once started, keeps the name of the graph that runs it", async () => {
    const runKey = await aStartedRun();
    expect((await recorder.runOf(runKey)).graph).toBe("hello");
  });

  test("started under a key a run already has, is refused naming the key, and the run is left as it was", async () => {
    const runKey = await aStartedRun();
    await recorder.finishRun(runKey);
    const failure = await failureOf(
      recorder.startRun({ runKey, graph: "email", input: { prompt: "something else" } }),
    );
    expect(failure).toBeInstanceOf(RunKeyTakenError);
    expect(String(failure)).toContain(runKey);
    expect(await recorder.runOf(runKey)).toMatchObject({
      status: "succeeded",
      graph: "hello",
      input: { prompt: "Say hello." },
    });
  });

  test("restarted under its key, for a resume, is marked started again and keeps what it was asked", async () => {
    const runKey = await aStartedRun();
    await recorder.failRun(runKey, "it broke");
    await recorder.restartRun(runKey);
    const run = await recorder.runOf(runKey);
    expect(run).toMatchObject({
      status: "started",
      input: { prompt: "Say hello." },
      failure: null,
    });
    expect(run.finishedAt).toBeNull();
  });

  test("that was never started cannot be read", async () => {
    await expect(recorder.runOf(randomUUID())).rejects.toBeInstanceOf(RunNotFoundError);
  });
});

describe("a stored response", () => {
  test("is read back whole, under its run", async () => {
    const runKey = await aStartedRun();
    const response = aResponse(runKey);
    await recorder.storeResponse(response);
    expect(await recorder.responsesOf(runKey)).toEqual([response]);
  });

  test("stored twice for the same attempt leaves one row", async () => {
    const runKey = await aStartedRun();
    const response = aResponse(runKey);
    await recorder.storeResponse(response);
    await recorder.storeResponse(response);
    const rows = await runQuery(url, "select id from api_responses where run_key = $1", [runKey]);
    expect(rows).toHaveLength(1);
  });

  test("keeps every attempt of one request apart", async () => {
    const runKey = await aStartedRun();
    const first = aResponse(runKey, { attempt: 1, status: 503, outcome: "answered, unavailable" });
    const second = aResponse(runKey, { requestKey: first.requestKey, attempt: 2 });
    await recorder.storeResponse(first);
    await recorder.storeResponse(second);
    expect((await recorder.responsesOf(runKey)).map((each) => each.attempt)).toEqual([1, 2]);
  });

  test("holds a key in a request's headers as its length, never its value", async () => {
    const runKey = await aStartedRun();
    const request = { headers: { Authorization: `Bearer ${KEY}` }, body: { name: "Big Bet" } };
    await recorder.storeResponse(aResponse(runKey, { request }));
    const rows = await runQuery(url, "select request::text from api_responses where run_key = $1", [
      runKey,
    ]);
    expect(String(rows[0]?.request)).not.toContain(KEY);
    expect(String(rows[0]?.request)).toContain(`${`Bearer ${KEY}`.length} characters`);
  });

  test("of an attempt with no answer has no status and no response", async () => {
    const runKey = await aStartedRun();
    const noAnswer = aResponse(runKey, {
      status: undefined,
      response: undefined,
      outcome: "connection failed",
    });
    await recorder.storeResponse(noAnswer);
    const [stored] = await recorder.responsesOf(runKey);
    expect(stored?.status).toBeUndefined();
    expect(stored?.response).toBeUndefined();
  });

  test("keeps when it was sent and answered as UTC to the millisecond", async () => {
    const runKey = await aStartedRun();
    await recorder.storeResponse(aResponse(runKey));
    const [row] = await runQuery(
      url,
      `select to_char(sent_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS') as sent,
              to_char(answered_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS') as answered
       from api_responses where run_key = $1`,
      [runKey],
    );
    expect(row).toEqual({ sent: "2026-12-23T21:00:00.001", answered: "2026-12-23T21:00:00.124" });
  });

  test("for a run that was never started is refused", async () => {
    await expect(recorder.storeResponse(aResponse(randomUUID()))).rejects.toBeInstanceOf(
      UnknownRunError,
    );
  });
});

describe("a secret of the program's own, wherever it appears in what is stored", () => {
  let knowingTheKey: RunRecorder;

  beforeAll(() => {
    knowingTheKey = new RunRecorder(database, [KEY]);
  });

  async function storedText(table: string, runKey: string): Promise<string> {
    const rows = await runQuery(url, `select * from ${table} where run_key = $1`, [runKey]);
    return JSON.stringify(rows);
  }

  test("is not in a stored response whose service repeated it back", async () => {
    const runKey = randomUUID();
    await knowingTheKey.startRun({ runKey, graph: "hello", input: { prompt: "Say hello." } });
    const response = { error: { message: `Incorrect API key provided: ${KEY}` } };
    await knowingTheKey.storeResponse(aResponse(runKey, { status: 401, response }));
    const stored = await storedText("api_responses", runKey);
    expect(stored).toContain("Incorrect API key provided");
    expect(stored).not.toContain(KEY);
  });

  test("is not in a stored request that carried it outside any field named as a secret", async () => {
    const runKey = randomUUID();
    await knowingTheKey.startRun({ runKey, graph: "hello", input: { prompt: "Say hello." } });
    const request = { body: { input: `My key is ${KEY}` } };
    await knowingTheKey.storeResponse(aResponse(runKey, { request }));
    expect(await storedText("api_responses", runKey)).not.toContain(KEY);
  });

  test("is not in the failure of a run whose error text held it", async () => {
    const runKey = randomUUID();
    await knowingTheKey.startRun({ runKey, graph: "hello", input: { prompt: "Say hello." } });
    await knowingTheKey.failRun(runKey, `Error: 401 Incorrect API key provided: ${KEY}`);
    const stored = await storedText("pipeline_runs", runKey);
    expect(stored).toContain("Incorrect API key provided");
    expect(stored).not.toContain(KEY);
  });

  test("is not in what a run was asked", async () => {
    const runKey = randomUUID();
    await knowingTheKey.startRun({ runKey, graph: "hello", input: { prompt: `Repeat ${KEY}` } });
    expect(await storedText("pipeline_runs", runKey)).not.toContain(KEY);
  });
});
