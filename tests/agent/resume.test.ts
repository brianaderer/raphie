import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { CheckpointNotFoundError } from "../../src/agent/checkpointed-run.ts";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import { emailGraph, emailHistory, writeEmail } from "../../src/agent/email-graph.ts";
import { type HelloParts, helloGraph, helloHistory, runHello } from "../../src/agent/hello.ts";
import { RunWithoutCheckpointsError, resumeRun } from "../../src/agent/resume.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { RunNotFoundError, RunRecorder } from "../../src/database/recorder.ts";
import { FirstCandidateChooser } from "../../src/model/chooser.ts";
import { RequestBudgetSpentError } from "../../src/requester/requester.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import {
  EMBEDDINGS_ANSWERING,
  type EmailGraphRig,
  HIGH_CONFIDENCE_HINTS,
  MODEL_UNAVAILABLE,
  modelWriting,
  newRun,
  PASSING_BODY,
  partsAgainst,
} from "../support/email-graph.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServer, type Reply, replyWith, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { LastCandidateChooser, SECOND_MODEL, TwoModelProvider } from "../support/two-models.ts";

/**
 * The one resume (plans/11-checkpointer.md): one function, `resumeRun`, continues any run from
 * one of its checkpoints, whichever graph ran it. Both graphs are resumed here through it,
 * against local stand-ins for the model and the helper and the real database. "What was first
 * sent" is what the stand-in received, byte for byte.
 */

const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const REQUEST = { instructions: "Answer plainly and briefly.", input: "Say hello to Jane." };

let databaseUrl: string;
let database: Database;
let checkpointer: Checkpointer;
const servers: LocalServer[] = [];
const folders: string[] = [];

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
  database = await Database.connect(databaseUrl, failOnConnectionLost);
  await applyMigrations(database);
  checkpointer = await checkpointerFor(database);
});

afterAll(async () => {
  await database.close();
});

afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

async function serverAnswering(...replies: Reply[]): Promise<LocalServer> {
  const server = await LocalServer.answering(...replies);
  servers.push(server);
  return server;
}

function scratchFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), "raphie-resume-"));
  folders.push(folder);
  return folder;
}

/** The hello graph's parts against a stand-in model, offered one model unless told otherwise. */
function helloPartsAgainst(
  model: LocalServer,
  offered?: Parameters<typeof handlerAgainst>[2],
): HelloParts {
  const { handler } = handlerAgainst(model, scratchFolder(), offered);
  return { handler, recorder: new RunRecorder(database, []), checkpointer };
}

async function aFinishedHelloRun(model: LocalServer, parts = helloPartsAgainst(model)) {
  const runKey = randomUUID();
  await runHello({ runKey, request: REQUEST }, parts);
  return runKey;
}

function resumeHello(from: { runKey: string; checkpointId?: string }, parts: HelloParts) {
  return resumeRun(helloGraph(from.runKey, parts), from, parts.recorder);
}

async function emailRig(...modelReplies: Reply[]): Promise<EmailGraphRig> {
  return {
    database,
    checkpointer,
    logFolder: scratchFolder(),
    model: await serverAnswering(...modelReplies),
    helper: await serverAnswering(replyWith(200, HIGH_CONFIDENCE_HINTS)),
    embeddings: await serverAnswering(EMBEDDINGS_ANSWERING),
  };
}

function resumeEmail(
  from: { runKey: string; checkpointId?: string },
  parts: ReturnType<typeof partsAgainst>["parts"],
) {
  return resumeRun(emailGraph(from.runKey, parts), from, parts.recorder);
}

async function firstCheckpointOf(runKey: string): Promise<string> {
  const [first] = await helloHistory(runKey, { checkpointer });
  if (first === undefined) throw new Error(`the run ${runKey} has no checkpoint`);
  return first.id;
}

async function runCount(runKey: string): Promise<number> {
  const rows = await runQuery(databaseUrl, "select 1 from pipeline_runs where run_key = $1", [
    runKey,
  ]);
  return rows.length;
}

describe("the hello graph, resumed", () => {
  test("with no checkpoint named, from a finished run's last: answers with its saved text and sends nothing", async () => {
    const model = await serverAnswering(HELLO);
    const runKey = await aFinishedHelloRun(model);
    const state = await resumeHello({ runKey }, helloPartsAgainst(model));
    expect(state.answer.text).toBe("Hello Jane.");
    expect(model.received).toHaveLength(1);
  });

  test("with no checkpoint named, a run that stopped part-way continues from its last checkpoint", async () => {
    const failing = await serverAnswering(MODEL_UNAVAILABLE);
    const runKey = randomUUID();
    await failureOf(runHello({ runKey, request: REQUEST }, helloPartsAgainst(failing)));
    const model = await serverAnswering(HELLO);
    const state = await resumeHello({ runKey }, helloPartsAgainst(model));
    expect(state.answer.text).toBe("Hello Jane.");
    expect(model.received).toHaveLength(1);
  });

  test("from the checkpoint named, sends the call that followed it again, byte for byte", async () => {
    const model = await serverAnswering(HELLO);
    const runKey = await aFinishedHelloRun(model);
    const from = { runKey, checkpointId: await firstCheckpointOf(runKey) };
    await resumeHello(from, helloPartsAgainst(model));
    expect(model.received).toHaveLength(2);
    expect(model.received[1]?.body).toBe(model.received[0]?.body);
  });

  test("asks the model the run first used, though the handler would now choose another", async () => {
    const model = await serverAnswering(HELLO);
    const choosingTheSecond = { Provider: TwoModelProvider, chooser: new LastCandidateChooser() };
    const runKey = await aFinishedHelloRun(model, helloPartsAgainst(model, choosingTheSecond));
    const choosingTheFirst = { Provider: TwoModelProvider, chooser: new FirstCandidateChooser() };
    const from = { runKey, checkpointId: await firstCheckpointOf(runKey) };
    await resumeHello(from, helloPartsAgainst(model, choosingTheFirst));
    expect(JSON.parse(model.received[1]?.body ?? "{}").model).toBe(SECOND_MODEL);
    expect(model.received[1]?.body).toBe(model.received[0]?.body);
  });

  test("raises the model's failure first, with the recorder's, when the failed resume cannot be recorded", async () => {
    const failing = await serverAnswering(MODEL_UNAVAILABLE);
    const runKey = randomUUID();
    await failureOf(runHello({ runKey, request: REQUEST }, helloPartsAgainst(failing)));
    const parts = helloPartsAgainst(await serverAnswering(MODEL_UNAVAILABLE));
    const cannotRecord = new Error("the database is unreachable");
    vi.spyOn(parts.recorder, "failRun").mockRejectedValue(cannotRecord);
    const failure = (await failureOf(resumeHello({ runKey }, parts))) as AggregateError;
    expect(failure).toBeInstanceOf(AggregateError);
    expect(failure.errors[0]).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.errors[1]).toBe(cannotRecord);
  });
});

describe("the email graph, resumed through the same function", () => {
  test("with no checkpoint named, from a finished run's last: answers with its saved email and calls nothing", async () => {
    const rig = await emailRig(modelWriting(PASSING_BODY));
    const run = newRun();
    const written = await writeEmail(run, partsAgainst(rig).parts);
    const state = await resumeEmail({ runKey: run.runKey }, partsAgainst(rig).parts);
    expect(state.passed?.email).toBe(written.email);
    expect(rig.model.received).toHaveLength(1);
    expect(rig.helper.received).toHaveLength(1);
  });

  test("with no checkpoint named, a run whose model failed continues from its last checkpoint and asks the helper nothing again", async () => {
    const stopped = await emailRig(MODEL_UNAVAILABLE);
    const run = newRun();
    await failureOf(writeEmail(run, partsAgainst(stopped).parts));
    const resumed = await emailRig(modelWriting(PASSING_BODY));
    const state = await resumeEmail({ runKey: run.runKey }, partsAgainst(resumed).parts);
    expect(state.passed).toBeDefined();
    expect(resumed.helper.received).toHaveLength(0);
    expect(resumed.model.received).toHaveLength(1);
  });

  test("from the checkpoint named, sends the model the call that followed it again, byte for byte", async () => {
    const rig = await emailRig(modelWriting(PASSING_BODY));
    const run = newRun();
    await writeEmail(run, partsAgainst(rig).parts);
    const { parts } = partsAgainst(rig);
    const [first] = await emailHistory(run.runKey, { checkpointer });
    await resumeEmail({ runKey: run.runKey, checkpointId: first?.id ?? "" }, parts);
    expect(rig.model.received).toHaveLength(2);
    expect(rig.model.received[1]?.body).toBe(rig.model.received[0]?.body);
  });

  test("asks the model the run first used, though the handler would now choose another", async () => {
    const rig = await emailRig(modelWriting(PASSING_BODY));
    const run = newRun();
    const choosingTheSecond = { Provider: TwoModelProvider, chooser: new LastCandidateChooser() };
    const firstHandler = handlerAgainst(rig.model, rig.logFolder, choosingTheSecond).handler;
    await writeEmail(run, partsAgainst(rig, { handler: firstHandler }).parts);
    const choosingTheFirst = { Provider: TwoModelProvider, chooser: new FirstCandidateChooser() };
    const laterHandler = handlerAgainst(rig.model, rig.logFolder, choosingTheFirst).handler;
    const { parts } = partsAgainst(rig, { handler: laterHandler });
    const [first] = await emailHistory(run.runKey, { checkpointer });
    await resumeEmail({ runKey: run.runKey, checkpointId: first?.id ?? "" }, parts);
    expect(JSON.parse(rig.model.received[1]?.body ?? "{}").model).toBe(SECOND_MODEL);
    expect(rig.model.received[1]?.body).toBe(rig.model.received[0]?.body);
  });
});

describe("a resume of what does not exist", () => {
  test("of a run key no run has, is refused naming it, creates no run and sends nothing", async () => {
    const model = await serverAnswering(HELLO);
    const unknown = randomUUID();
    const failure = await failureOf(resumeHello({ runKey: unknown }, helloPartsAgainst(model)));
    expect(failure).toBeInstanceOf(RunNotFoundError);
    expect(String(failure)).toContain(unknown);
    expect(await runCount(unknown)).toBe(0);
    expect(model.received).toHaveLength(0);
  });

  test("of a run key no run has, with a checkpoint named, is refused naming the run", async () => {
    const model = await serverAnswering(HELLO);
    const unknown = randomUUID();
    const from = { runKey: unknown, checkpointId: randomUUID() };
    const failure = await failureOf(resumeHello(from, helloPartsAgainst(model)));
    expect(failure).toBeInstanceOf(RunNotFoundError);
    expect(await runCount(unknown)).toBe(0);
  });

  test("of a run recorded before LangGraph saved any checkpoint, with none named, is refused naming the run and sends nothing", async () => {
    const model = await serverAnswering(HELLO);
    const runKey = randomUUID();
    await new RunRecorder(database, []).startRun({ runKey, graph: "hello", input: REQUEST });
    const failure = await failureOf(resumeHello({ runKey }, helloPartsAgainst(model)));
    expect(failure).toBeInstanceOf(RunWithoutCheckpointsError);
    expect(String(failure)).toContain(runKey);
    expect(model.received).toHaveLength(0);
  });

  test("from a checkpoint id the run does not have, is refused naming it and sends nothing", async () => {
    const model = await serverAnswering(HELLO);
    const runKey = await aFinishedHelloRun(model);
    const unknown = randomUUID();
    const failure = await failureOf(
      resumeHello({ runKey, checkpointId: unknown }, helloPartsAgainst(model)),
    );
    expect(failure).toBeInstanceOf(CheckpointNotFoundError);
    expect(String(failure)).toContain(unknown);
    expect(model.received).toHaveLength(1);
  });
});
