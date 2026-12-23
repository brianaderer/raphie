import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  HandlerChatModel,
  UnsupportedConversationError,
} from "../../src/agent/handler-chat-model.ts";
import type { FinishedModelCall } from "../../src/model/handler.ts";
import { LocalServer, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";

const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));

let logFolder: string;
let server: LocalServer;

beforeEach(async () => {
  logFolder = mkdtempSync(join(tmpdir(), "raphie-chat-model-"));
  server = await LocalServer.answering(HELLO);
});

afterEach(async () => {
  await server.close();
  rmSync(logFolder, { recursive: true });
});

const KIND = "greeting";

function chatModel(listeners = {}) {
  return new HandlerChatModel({
    handler: handlerAgainst(server, logFolder).handler,
    requestKind: KIND,
    listeners,
  });
}

function bodySent(): { instructions?: string; input?: string; prompt_cache_key?: string } {
  return JSON.parse(server.received[0]?.body ?? "{}");
}

describe("the chat model that hands each call to the request handler", () => {
  test("answers with the model's text as a message", async () => {
    const answer = await chatModel().invoke([new HumanMessage("Say hello to Jane.")]);
    expect(answer.text).toBe("Hello Jane.");
  });

  test("sends the system messages as the instructions and the human ones as the input", async () => {
    await chatModel().invoke([
      new SystemMessage("Answer briefly."),
      new HumanMessage("Say hello."),
    ]);
    expect(bodySent()).toMatchObject({ instructions: "Answer briefly.", input: "Say hello." });
  });

  test("asks for its calls as requests of its own kind, which the provider sends as the cache key", async () => {
    await chatModel().invoke([new HumanMessage("Say hello.")]);
    expect(bodySent().prompt_cache_key).toBe(KIND);
  });

  test("names the provider, the model and the attempts in the message's metadata", async () => {
    const answer = await chatModel().invoke([new HumanMessage("Say hello.")]);
    expect(answer.response_metadata).toMatchObject({ provider: "openai", attempts: 1 });
    expect(answer.response_metadata.model).toEqual(expect.any(String));
  });

  test("hands the finished call to its listener", async () => {
    const finished: FinishedModelCall[] = [];
    const onCallFinished = async (call: FinishedModelCall) => {
      finished.push(call);
    };
    await chatModel({ onCallFinished }).invoke([new HumanMessage("Say hello.")]);
    expect(finished).toHaveLength(1);
  });

  test("refuses a conversation it cannot pass on whole, and asks the model nothing", async () => {
    const conversation = [new HumanMessage("Hi"), new AIMessage("Hello"), new HumanMessage("And?")];
    await expect(chatModel().invoke(conversation)).rejects.toBeInstanceOf(
      UnsupportedConversationError,
    );
    expect(server.received).toHaveLength(0);
  });
});
