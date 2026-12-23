import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { RunRecorder } from "../database/recorder.ts";
import type { RequestEventListener } from "../events/events.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";
import { storeModelCall } from "./call-record.ts";
import { HandlerChatModel } from "./handler-chat-model.ts";

/**
 * The stub graph (plans/10-agent.md): one step that asks the model, through the request handler,
 * and answers with its text. It stands where the pipeline's graph will stand, so the run's
 * record, the handler and the database are exercised end to end before the real steps exist.
 */

export interface HelloParts {
  handler: ModelRequestHandler;
  recorder: RunRecorder;
  onEvent?: RequestEventListener;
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

const HelloState = Annotation.Root({
  request: Annotation<HelloRun["request"]>(),
  answer: Annotation<HelloAnswer>(),
});

/** Runs the graph once: the run recorded as started, each call stored, then marked as it ended. */
export async function runHello(run: HelloRun, parts: HelloParts): Promise<HelloAnswer> {
  await parts.recorder.startRun(run.runKey, run.request);
  try {
    const { answer } = await helloGraph(run.runKey, parts).invoke({ request: run.request });
    await parts.recorder.finishRun(run.runKey);
    return answer;
  } catch (error) {
    await parts.recorder.failRun(run.runKey, String(error));
    throw error;
  }
}

function helloGraph(runKey: string, parts: HelloParts) {
  const chatModel = new HandlerChatModel({
    handler: parts.handler,
    requestKind: HELLO_STEP,
    listeners: {
      onEvent: parts.onEvent,
      onCallFinished: (call) => storeModelCall(parts.recorder, { runKey, step: HELLO_STEP }, call),
    },
  });
  const askTheModel = async ({ request }: typeof HelloState.State) => {
    const message = await chatModel.invoke([
      new SystemMessage(request.instructions),
      new HumanMessage(request.input),
    ]);
    const { provider, model, attempts } = message.response_metadata;
    return { answer: { text: message.text, provider, model, attempts } };
  };
  return new StateGraph(HelloState)
    .addNode(HELLO_STEP, askTheModel)
    .addEdge(START, HELLO_STEP)
    .addEdge(HELLO_STEP, END)
    .compile();
}
