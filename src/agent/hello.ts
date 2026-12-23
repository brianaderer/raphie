import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { RunRecorder } from "../database/recorder.ts";
import type { RequestEventListener } from "../events/events.ts";
import type { DescribedCall, ModelRequestHandler } from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";
import { storeModelCall } from "./call-record.ts";
import {
  type Checkpointed,
  historyOf,
  lastStateOf,
  type RunCheckpoint,
  resumeCheckpointed,
  runCheckpointed,
  savedChannelsAt,
  stepAheadOf,
} from "./checkpointed-run.ts";
import type { Checkpointer } from "./checkpointer.ts";
import { HandlerChatModel } from "./handler-chat-model.ts";

/**
 * The stub graph (plans/10-agent.md): one step that asks the model, through the request handler,
 * and answers with its text, then the guards, if any. It stands where the pipeline's graph will
 * stand, so the run's record, the handler, the database and the checkpointer are exercised end
 * to end before the real steps exist.
 */

/** What reading a run's checkpoints needs: no model, no recorder. */
export interface HelloReading {
  checkpointer: Checkpointer;
  /** Steps after the model's, each adding its verdict to the state (plans/12-guards.md). */
  guards?: Guard[];
}

export interface HelloParts extends HelloReading {
  handler: ModelRequestHandler;
  recorder: RunRecorder;
  onEvent?: RequestEventListener;
}

/**
 * The hook point for a guard (proposed; plans/12-guards.md is not built): a step between steps
 * whose verdict is part of the state, so it is checkpointed like any other step's result.
 */
export interface Guard {
  name: string;
  judge(state: HelloState): Promise<unknown>;
}

export interface HelloRun {
  runKey: string;
  /** The step names the request's kind itself. */
  request: Omit<ModelRequest, "kind">;
}

export interface HelloAnswer {
  text: string;
  provider: string;
  model: string;
  attempts: number;
}

/** The name the step's calls are stored under. */
export const HELLO_STEP = "hello";

const HelloStateShape = Annotation.Root({
  request: Annotation<HelloRun["request"]>(),
  answer: Annotation<HelloAnswer>(),
  verdicts: Annotation<Record<string, unknown>>({
    reducer: (earlier, added) => ({ ...earlier, ...added }),
    default: () => ({}),
  }),
});

export type HelloState = typeof HelloStateShape.State;

/**
 * Runs the graph under the run's key: a new run from the start; a run that stopped part-way from
 * its last checkpoint; a finished run not at all, answering with what it saved.
 */
export async function runHello(run: HelloRun, parts: HelloParts): Promise<HelloAnswer> {
  const graph = helloGraph(run.runKey, parts);
  const firstState = { request: run.request };
  const state = await runCheckpointed(graph, { ...run, firstState }, parts.recorder);
  return state.answer;
}

/**
 * Runs the graph again from one of the run's checkpoints, asking for nothing: what the steps
 * after it need is in the checkpoint. A checkpoint after the last step answers with what it saved.
 */
export async function resumeHello(from: RunCheckpoint, parts: HelloParts): Promise<HelloAnswer> {
  const state = await resumeCheckpointed(helloGraph(from.runKey, parts), from, parts.recorder);
  return state.answer;
}

/** The prompt a checkpoint holds, and the call that follows it, rebuilt without sending it. */
export interface RebuiltCall extends DescribedCall {
  request: ModelRequest;
}

/** From any checkpoint of a run, its prompt and the model call made with it, as it was sent. */
export async function rebuiltHelloCall(
  from: RunCheckpoint,
  parts: Pick<HelloParts, "checkpointer" | "handler">,
): Promise<RebuiltCall> {
  const request = { kind: HELLO_STEP, ...(await promptAt(from, parts.checkpointer)) };
  return { request, ...parts.handler.callFor(request) };
}

/** The request the run was given: in the state from LangGraph's first step on, its input before. */
async function promptAt(
  from: RunCheckpoint,
  checkpointer: Checkpointer,
): Promise<HelloRun["request"]> {
  const saved = await savedChannelsAt(checkpointer, from);
  const asGiven = saved[START] as Partial<HelloState> | undefined;
  const request = (saved.request as HelloRun["request"] | undefined) ?? asGiven?.request;
  if (request === undefined) throw new NoSavedPromptError(from);
  return request;
}

/** The checkpoint holds no prompt, which only a checkpoint not written by this graph could be. */
export class NoSavedPromptError extends Error {
  constructor(from: RunCheckpoint) {
    super(`The checkpoint ${from.checkpointId} of the run ${from.runKey} holds no prompt.`);
    this.name = "NoSavedPromptError";
  }
}

/** The run's checkpoints, oldest first, each with the step whose result it holds. */
export async function helloHistory(runKey: string, reading: HelloReading): Promise<Checkpointed[]> {
  return historyOf(readingGraph(reading), runKey);
}

/** The text a finished run saved as its answer. */
export async function helloAnswerOf(runKey: string, reading: HelloReading): Promise<string> {
  const state = (await lastStateOf(readingGraph(reading), runKey)) as Partial<HelloState>;
  if (state.answer === undefined) throw new NoSavedAnswerError(runKey);
  return state.answer.text;
}

/** The step a run that stopped part-way was on: the next one its last checkpoint had to run. */
export async function helloStoppedAt(runKey: string, reading: HelloReading): Promise<string> {
  return stepAheadOf(readingGraph(reading), runKey);
}

/** The run has no answer saved: it has not finished, or no run has its key. */
export class NoSavedAnswerError extends Error {
  constructor(runKey: string) {
    super(`The run ${runKey} has no saved answer.`);
    this.name = "NoSavedAnswerError";
  }
}

function helloGraph(runKey: string, parts: HelloParts) {
  return compiledHello(modelStep(runKey, parts), parts);
}

/** The same graph, for reading what was saved; reading runs no step, so it is given no model. */
function readingGraph(reading: HelloReading) {
  return compiledHello(async () => {
    throw new Error("A graph opened to read a run's checkpoints runs no step.");
  }, reading);
}

function compiledHello(
  askTheModel: (state: HelloState) => Promise<Partial<HelloState>>,
  reading: HelloReading,
) {
  const graph = new StateGraph(HelloStateShape).addNode(HELLO_STEP, askTheModel);
  const guards = reading.guards ?? [];
  const order = [HELLO_STEP, ...guards.map((guard) => guard.name)];
  for (const guard of guards) graph.addNode(guard.name, guardStep(guard));
  // LangGraph types each edge by the nodes added before it; the names here are those nodes.
  const edges = graph as unknown as StateGraph<
    typeof HelloStateShape,
    HelloState,
    Partial<HelloState>,
    string
  >;
  [START, ...order].forEach((from, index) => {
    edges.addEdge(from, order[index] ?? END);
  });
  return edges.compile({ checkpointer: reading.checkpointer });
}

function modelStep(runKey: string, parts: HelloParts) {
  const chatModel = new HandlerChatModel({
    handler: parts.handler,
    requestKind: HELLO_STEP,
    listeners: {
      onEvent: parts.onEvent,
      onCallFinished: (call) => storeModelCall(parts.recorder, { runKey, step: HELLO_STEP }, call),
    },
  });
  return async ({ request }: HelloState) => {
    const message = await chatModel.invoke([
      new SystemMessage(request.instructions),
      new HumanMessage(request.input),
    ]);
    // HandlerChatModel puts these three in every answer's metadata.
    const { provider, model, attempts } = message.response_metadata as Omit<HelloAnswer, "text">;
    return { answer: { text: message.text, provider, model, attempts } };
  };
}

function guardStep(guard: Guard) {
  return async (state: HelloState) => ({ verdicts: { [guard.name]: await guard.judge(state) } });
}
