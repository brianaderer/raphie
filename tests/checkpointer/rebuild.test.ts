import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { START } from "@langchain/langgraph";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { CheckpointNotFoundError, THE_INPUT } from "../../src/agent/checkpointed-run.ts";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import {
  HELLO_STEP,
  type HelloParts,
  helloHistory,
  rebuiltHelloCall,
  resumeHello,
  runHello,
} from "../../src/agent/hello.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { RunRecorder } from "../../src/database/recorder.ts";
import { FirstCandidateChooser } from "../../src/model/chooser.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServer, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { FIRST_MODEL, LastCandidateChooser, TwoModelProvider } from "../support/two-models.ts";

/**
 * A checkpoint holds enough to rebuild the prompt and the call that followed it, exactly, so a
 * run resumed from any checkpoint asks the person for nothing (plans/11-checkpointer.md).
 * "What was first sent" is what the local stand-in for the model received, byte for byte.
 */

const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const REQUEST = {
  instructions: "Answer plainly and briefly.",
  input: 'Say hello to Jane — "quoted", with a line\nbreak and a café.',
};

let database: Database;
let databaseUrl: string;
let checkpointer: Checkpointer;
let logFolder: string;
let server: LocalServer;
let parts: HelloParts;
let runKey: string;
let firstSent: string;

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
  logFolder = mkdtempSync(join(tmpdir(), "raphie-rebuild-"));
  server = await LocalServer.answering(HELLO);
  const { handler } = handlerAgainst(server, logFolder);
  parts = { handler, recorder: new RunRecorder(database, []), checkpointer };
  runKey = randomUUID();
  await runHello({ runKey, request: REQUEST }, parts);
  firstSent = server.received[0]?.body ?? "";
});

afterEach(async () => {
  await server.close();
  rmSync(logFolder, { recursive: true });
});

async function checkpointIds(): Promise<{ id: string; after: string }[]> {
  return (await helloHistory(runKey, parts)).map(({ id, after }) => ({ id, after }));
}

describe("from any checkpoint of a run", () => {
  test("the run has the checkpoints the rebuild is tried on", async () => {
    const steps = (await checkpointIds()).map((checkpoint) => checkpoint.after);
    expect(steps).toEqual([THE_INPUT, START, "hello"]);
  });

  test("the prompt is rebuilt as it was given, under the step's kind of request", async () => {
    for (const { id } of await checkpointIds()) {
      const rebuilt = await rebuiltHelloCall({ runKey, checkpointId: id }, parts);
      expect(rebuilt.request).toEqual({ kind: HELLO_STEP, ...REQUEST });
    }
  });

  test("the call that followed is rebuilt equal, byte for byte, to what was first sent", async () => {
    for (const { id } of await checkpointIds()) {
      const rebuilt = await rebuiltHelloCall({ runKey, checkpointId: id }, parts);
      expect(JSON.stringify(rebuilt.body)).toBe(firstSent);
    }
  });

  test("the call is rebuilt for the model the run first used, though the handler would now choose another", async () => {
    const choosingTheFirst = { Provider: TwoModelProvider, chooser: new FirstCandidateChooser() };
    const firstHandler = handlerAgainst(server, logFolder, choosingTheFirst).handler;
    const twoModelRun = randomUUID();
    await runHello({ runKey: twoModelRun, request: REQUEST }, { ...parts, handler: firstHandler });
    const sent = server.received.at(-1)?.body ?? "";
    const choosingTheSecond = { Provider: TwoModelProvider, chooser: new LastCandidateChooser() };
    const { handler } = handlerAgainst(server, logFolder, choosingTheSecond);
    for (const { id } of await helloHistory(twoModelRun, parts)) {
      const from = { runKey: twoModelRun, checkpointId: id };
      const rebuilt = await rebuiltHelloCall(from, { checkpointer, handler });
      expect(rebuilt.model).toBe(FIRST_MODEL);
      expect(JSON.stringify(rebuilt.body)).toBe(sent);
    }
  });
});

describe("a run resumed from a checkpoint", () => {
  test("from each checkpoint before the model's step, sends that same call again", async () => {
    const beforeTheModel = (await checkpointIds()).filter(({ after }) => after !== "hello");
    for (const { id } of beforeTheModel) {
      await resumeHello({ runKey, checkpointId: id }, parts);
    }
    const resent = server.received.slice(1).map((request) => request.body);
    expect(resent).toEqual(beforeTheModel.map(() => firstSent));
  });

  test("answers with the model's text, and the run is recorded as succeeded", async () => {
    const [input] = await checkpointIds();
    const answer = await resumeHello({ runKey, checkpointId: input?.id ?? "" }, parts);
    expect(answer.text).toBe("Hello Jane.");
    const [run] = await runQuery(
      databaseUrl,
      "select status from pipeline_runs where run_key = $1",
      [runKey],
    );
    expect(run).toEqual({ status: "succeeded" });
  });

  test("from the checkpoint after the model's step, has nothing to run, sends nothing and answers with the saved text", async () => {
    const last = (await checkpointIds()).at(-1);
    const answer = await resumeHello({ runKey, checkpointId: last?.id ?? "" }, parts);
    expect(answer.text).toBe("Hello Jane.");
    expect(server.received).toHaveLength(1);
  });

  test("keeps every earlier checkpoint, and its history still names each one's step", async () => {
    const before = await checkpointIds();
    await resumeHello({ runKey, checkpointId: before[0]?.id ?? "" }, parts);
    const after = await checkpointIds();
    expect(after.slice(0, before.length)).toEqual(before);
    // LangGraph begins the resumed branch with a copy of the checkpoint it was resumed from.
    expect(after.slice(before.length).map((checkpoint) => checkpoint.after)).toEqual([
      THE_INPUT,
      START,
      "hello",
    ]);
  });

  test("begins with a copy that names the checkpoint it was resumed from", async () => {
    const [input] = await helloHistory(runKey, parts);
    await resumeHello({ runKey, checkpointId: input?.id ?? "" }, parts);
    const history = await helloHistory(runKey, parts);
    expect(history.map((checkpoint) => checkpoint.resumedFrom)).toEqual([
      undefined,
      undefined,
      undefined,
      input?.id,
      undefined,
      undefined,
    ]);
  });

  test("from a checkpoint id the run does not have, is refused naming it, and sends nothing", async () => {
    const unknown = randomUUID();
    const failure = await failureOf(resumeHello({ runKey, checkpointId: unknown }, parts));
    expect(failure).toBeInstanceOf(CheckpointNotFoundError);
    expect(String(failure)).toContain(unknown);
    expect(server.received).toHaveLength(1);
  });

  test("from another run's checkpoint, is refused", async () => {
    const otherRun = randomUUID();
    await runHello({ runKey: otherRun, request: REQUEST }, parts);
    const [theirs] = (await helloHistory(otherRun, parts)).map((checkpoint) => checkpoint.id);
    const failure = await failureOf(resumeHello({ runKey, checkpointId: theirs ?? "" }, parts));
    expect(failure).toBeInstanceOf(CheckpointNotFoundError);
  });
});
