import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { runHello } from "../../src/agent/hello.ts";
import { type CommandContext, isForThePersonToFix } from "../../src/cli/command.ts";
import { HelloRunPrinter } from "../../src/cli/hello-run.ts";
import { readSettings } from "../../src/config/config.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { RunKeyTakenError } from "../../src/database/recorder.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServer, replyWithEvents } from "../support/local-server.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

/**
 * A new run started under a key a run already has (plans/11-checkpointer.md): a person must not
 * lose a run by reusing its key. The run is started through the printer `test-model` uses, in a
 * real database, against a local stand-in for the model. No command takes a key for a new run
 * yet, so the refusal is read where the program decides how to say it: an error for the person
 * to fix is said as its message alone, with exit 2.
 */

const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const REQUEST = { instructions: "Answer plainly and briefly.", input: "Say hello to Jane." };
const EVERYTHING_A_RUN_WRITES = `
  select
    (select json_agg(r order by r.run_key) from pipeline_runs r) as runs,
    (select count(*) from checkpoints) as checkpoints,
    (select count(*) from checkpoint_writes) as writes,
    (select count(*) from api_responses) as responses`;

let databaseUrl: string;
let database: Database;
let model: LocalServer;
let logFolder: string;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
  database = await Database.connect(databaseUrl, failOnConnectionLost);
  await applyMigrations(database);
  model = await LocalServer.answering(HELLO);
  logFolder = createScratchFolder("run-key-taken");
});

afterAll(async () => {
  await model.close();
  await database.close();
  removeScratchFolder(logFolder);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function contextOfOneCommand(): CommandContext {
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: "a-dummy-key",
    OPENAI_BASE_URL: model.url,
    DATABASE_URL: databaseUrl,
  };
  return {
    settings: readSettings(environment),
    environment,
    withDatabase: (work) => work(database),
  };
}

function helloRunUnder(runKey: string): Promise<number> {
  return new HelloRunPrinter(contextOfOneCommand()).run(runKey, (parts) =>
    runHello({ runKey, request: REQUEST }, parts),
  );
}

/** A finished run under the key, its printing kept off the test's output. */
async function aFinishedRunUnder(runKey: string): Promise<void> {
  await printedWhile(() => helloRunUnder(runKey)).done;
  vi.restoreAllMocks();
}

function printedWhile<Result>(work: () => Promise<Result>) {
  const printed: string[] = [];
  vi.spyOn(console, "log").mockImplementation((line) => printed.push(String(line)));
  vi.spyOn(process.stdout, "write").mockImplementation((text) => printed.push(String(text)) > 0);
  return { printed, done: work() };
}

describe("a new run under a key a run already has", () => {
  test("is refused as the person's to fix, naming the key", async () => {
    const runKey = randomUUID();
    await aFinishedRunUnder(runKey);
    const failure = await failureOf(printedWhile(() => helloRunUnder(runKey)).done);
    expect(failure).toBeInstanceOf(RunKeyTakenError);
    expect(isForThePersonToFix(failure)).toBe(true);
    expect(String(failure)).toContain(runKey);
  });

  test("prints nothing before the refusal: no run line, no log path, no tally", async () => {
    const runKey = randomUUID();
    await aFinishedRunUnder(runKey);
    const second = printedWhile(() => helloRunUnder(runKey));
    await failureOf(second.done);
    expect(second.printed).toEqual([]);
  });

  test("writes nothing and sends nothing: the first run's record and checkpoints are as they were", async () => {
    const runKey = randomUUID();
    await aFinishedRunUnder(runKey);
    const before = await runQuery(databaseUrl, EVERYTHING_A_RUN_WRITES);
    const sentBefore = model.received.length;
    await failureOf(printedWhile(() => helloRunUnder(runKey)).done);
    expect(await runQuery(databaseUrl, EVERYTHING_A_RUN_WRITES)).toEqual(before);
    expect(model.received).toHaveLength(sentBefore);
  });
});
