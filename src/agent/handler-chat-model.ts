import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage, type BaseMessage } from "@langchain/core/messages";
import type { ChatResult } from "@langchain/core/outputs";
import type { CompletionListeners, ModelAnswer, ModelRequestHandler } from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";

/**
 * A chat model, to LangChain's interface, that hands every call to the model request handler
 * (plans/10-agent.md, plans/07-agentic-request-handler.md, Invariant). A graph step sees an
 * ordinary chat model; underneath, the requester's limits, the log, the tally, the alerts and
 * the record apply. A LangChain feature that needs more of the interface (tool calls,
 * structured output) is passed through here when a step first needs it.
 */

export interface HandlerChatModelParts {
  handler: ModelRequestHandler;
  /** The kind of request every call of this model is: one model per step, one kind per step. */
  requestKind: string;
  /** Told of the call's events and of the finished call, for this model's whole life. */
  listeners?: CompletionListeners;
}

/** The conversation has something the handler's request cannot carry, so nothing was sent. */
export class UnsupportedConversationError extends Error {
  constructor(found: string) {
    super(
      `The request handler takes system messages followed by human ones; this conversation has ${found}.`,
    );
    this.name = "UnsupportedConversationError";
  }
}

const SYSTEM = "system";
const HUMAN = "human";
const PARTS_APART = "\n\n";

export class HandlerChatModel extends BaseChatModel {
  private readonly handler: ModelRequestHandler;
  private readonly requestKind: string;
  private readonly listeners: CompletionListeners;

  constructor(parts: HandlerChatModelParts) {
    super({});
    this.handler = parts.handler;
    this.requestKind = parts.requestKind;
    this.listeners = parts.listeners ?? {};
  }

  _llmType(): string {
    return "model-request-handler";
  }

  async _generate(messages: BaseMessage[]): Promise<ChatResult> {
    const request = { kind: this.requestKind, ...promptOf(messages) };
    const answer = await this.handler.complete(request, this.listeners);
    return { generations: [{ text: answer.text, message: messageOf(answer) }] };
  }
}

/** System messages become the instructions, which come first; human messages the input. */
function promptOf(messages: BaseMessage[]): Omit<ModelRequest, "kind"> {
  const types = messages.map((message) => message.getType());
  const firstHuman = types.indexOf(HUMAN);
  const isSystemThenHuman =
    firstHuman !== -1 &&
    types.every((type, index) => type === (index < firstHuman ? SYSTEM : HUMAN));
  if (!isSystemThenHuman) throw new UnsupportedConversationError(types.join(", "));
  return {
    instructions: textOf(messages.slice(0, firstHuman)),
    input: textOf(messages.slice(firstHuman)),
  };
}

function textOf(messages: BaseMessage[]): string {
  return messages.map((message) => message.text).join(PARTS_APART);
}

function messageOf(answer: ModelAnswer): AIMessage {
  return new AIMessage({
    content: answer.text,
    response_metadata: {
      provider: answer.provider,
      model: answer.model,
      requestId: answer.requestId,
      attempts: answer.attempts.length,
    },
  });
}
