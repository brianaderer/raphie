import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import { HELLO_STEP, runHello } from "../../src/agent/hello.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { RunRecorder } from "../../src/database/recorder.ts";
import { EventName, type RequestEvent } from "../../src/events/events.ts";
import { RequestBudgetSpentError } from "../../src/requester/requester.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { LocalServer, replyWith, replyWithEvents } from "../support/local-server.ts";
import { type HandlerAndItsRecords, handlerAgainst } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";

const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
const REQUEST = { instructions: "Answer plainly and briefly.", input: "Say hello to Jane." };

let databaseUrl: string;
let database: Database;
let checkpointer: Checkpointer;
let logFolder: string;
let server: LocalServer | undefined;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
  database = await Database.connect(databaseUrl, failOnConnectionLost);
  await applyMigrations(database);
  checkpointer = await checkpointerFor(database);
});

afterAll(async () => {
  await database.close();
});

beforeEach(() => {
  logFolder = mkdtempSync(join(tmpdir(), "raphie-hello-"));
});

afterEach(async () => {
  await server?.close();
  server = undefined;
  rmSync(logFolder, { recursive: true });
});

async function helloAgainst(...replies: Parameters<typeof LocalServer.answering>) {
  server = await LocalServer.answering(...replies);
  const records = handlerAgainst(server, logFolder);
  const events: RequestEvent[] = [];
  const runKey = randomUUID();
  const recorder = new RunRecorder(database, []);
  const parts = {
    handler: records.handler,
    recorder,
    checkpointer,
    onEvent: (event: RequestEvent) => events.push(event),
  };
  return {
    runKey,
    records,
    events,
    recorder,
    run: () => runHello({ runKey, request: REQUEST }, parts),
  };
}

async function failureOf(running: Promise<unknown>): Promise<unknown> {
  return running.then(
    () => {
      throw new Error("the run succeeded, and was expected to fail");
    },
    (error: unknown) => error,
  );
}

function bodySent(index = 0): { instructions?: string; input?: string } {
  return JSON.parse(server?.received[index]?.body ?? "{}");
}

describe("the hello graph", () => {
  test("returns the model's text, with the provider, the model and the attempts", async () => {
    const { run } = await helloAgainst(HELLO);
    expect(await run()).toMatchObject({ text: "Hello Jane.", provider: "openai", attempts: 1 });
  });

  test("asks the model exactly once", async () => {
    const { run } = await helloAgainst(HELLO);
    await run();
    expect(server?.received).toHaveLength(1);
  });

  test("still returns the text after a 503 then a 200, in two attempts", async () => {
    const { run } = await helloAgainst(UNAVAILABLE, HELLO);
    expect(await run()).toMatchObject({ text: "Hello Jane.", attempts: 2 });
  });

  test("fails when the model fails, carrying every attempt", async () => {
    const { run } = await helloAgainst(UNAVAILABLE);
    const failure = (await failureOf(run())) as RequestBudgetSpentError;
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.attempts).toHaveLength(3);
  });

  test("tells the listener of events and tokens in order", async () => {
    const { run, events } = await helloAgainst(HELLO);
    await run();
    expect(events.map((event) => event.name)).toEqual([
      EventName.RequestStarted,
      EventName.AttemptStarted,
      EventName.Token,
      EventName.Token,
      EventName.AttemptAnswered,
      EventName.RequestSucceeded,
    ]);
  });

  test("asks as a request of the step's kind, which reaches the service as the cache key", async () => {
    const { run } = await helloAgainst(HELLO);
    await run();
    expect(bodySent()).toMatchObject({ prompt_cache_key: HELLO_STEP });
  });

  test("sends the prompt as the input, with the instructions ahead of it", async () => {
    const { run } = await helloAgainst(HELLO);
    await run();
    expect(bodySent()).toMatchObject({ instructions: REQUEST.instructions, input: REQUEST.input });
    expect(Object.keys(bodySent()).indexOf("instructions")).toBeLessThan(
      Object.keys(bodySent()).indexOf("input"),
    );
  });

  test("goes through the handler: the call is in the request log, the tally and before the alerter", async () => {
    const { run, records } = await helloAgainst(UNAVAILABLE, HELLO);
    await run();
    const { logger, tally, alerts }: HandlerAndItsRecords = records;
    expect(readFileSync(logger.filePath, "utf8")).toContain(REQUEST.input);
    expect(tally.figuresFor("openai", "gpt-5.5").calls).toBe(2);
    expect(alerts.delivered).toHaveLength(1);
  });

  test("records the run under its key, and each attempt under the step that made it", async () => {
    const { run, runKey } = await helloAgainst(UNAVAILABLE, HELLO);
    await run();
    const runs = await runQuery(
      databaseUrl,
      "select status from pipeline_runs where run_key = $1",
      [runKey],
    );
    const steps = await runQuery(
      databaseUrl,
      "select step, attempt from api_responses where run_key = $1 order by attempt",
      [runKey],
    );
    expect(runs).toEqual([{ status: "succeeded" }]);
    expect(steps).toEqual([
      { step: "hello", attempt: 1 },
      { step: "hello", attempt: 2 },
    ]);
  });

  test("records a run whose model failed as failed", async () => {
    const { run, runKey } = await helloAgainst(UNAVAILABLE);
    await failureOf(run());
    const [stored] = await runQuery(
      databaseUrl,
      "select status from pipeline_runs where run_key = $1",
      [runKey],
    );
    expect(stored).toEqual({ status: "failed" });
  });

  test("raises the model's failure first, with the recorder's, when the failed run cannot be recorded", async () => {
    const { run, recorder } = await helloAgainst(UNAVAILABLE);
    const cannotRecord = new Error("the database is unreachable");
    vi.spyOn(recorder, "failRun").mockRejectedValue(cannotRecord);
    const failure = (await failureOf(run())) as AggregateError;
    expect(failure).toBeInstanceOf(AggregateError);
    expect(failure.errors[0]).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.errors[1]).toBe(cannotRecord);
  });
});
