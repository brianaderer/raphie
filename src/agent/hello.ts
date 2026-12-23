import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { RunRecorder } from "../database/recorder.ts";
import type { RequestEventListener } from "../events/events.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";
import { storeModelCall } from "./call-record.ts";
import { type Checkpointed, historyOf, runCheckpointed } from "./checkpointed-run.ts";
import type { Checkpointer } from "./checkpointer.ts";
import { HandlerChatModel } from "./handler-chat-model.ts";

/**
 * The stub graph (plans/10-agent.md): one step that asks the model, through the request handler,
 * and answers with its text, then the guards, if any. It stands where the pipeline's graph will
 * stand, so the run's record, the handler, the database and the checkpointer are exercised end
 * to end before the real steps exist.
 */

export interface HelloParts {
  handler: ModelRequestHandler;
  recorder: RunRecorder;
  checkpointer: Checkpointer;
  /** Steps after the model's, each adding its verdict to the state (plans/12-guards.md). */
  guards?: Guard[];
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

/** The run's checkpoints, oldest first, each with the step whose result it holds. */
export async function helloHistory(runKey: string, parts: HelloParts): Promise<Checkpointed[]> {
  return historyOf(helloGraph(runKey, parts), runKey);
}

function helloGraph(runKey: string, parts: HelloParts) {
  const askTheModel = modelStep(runKey, parts);
  const graph = new StateGraph(HelloStateShape).addNode(HELLO_STEP, askTheModel);
  const guards = parts.guards ?? [];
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
  return edges.compile({ checkpointer: parts.checkpointer });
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
    const { provider, model, attempts } = message.response_metadata;
    return { answer: { text: message.text, provider, model, attempts } };
  };
}

function guardStep(guard: Guard) {
  return async (state: HelloState) => ({ verdicts: { [guard.name]: await guard.judge(state) } });
}
