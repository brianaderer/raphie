import type { ServerResponse } from "node:http";
import { LocalServer, type ReceivedRequest, type Reply } from "./local-server.ts";

/**
 * One local server in OpenAI's place, as a command reaches it through OPENAI_BASE_URL: it
 * answers the model's requests and the embeddings requests each from a list of its own, by the
 * path asked for, so a test can say what each draft and the alignment score get. As with
 * LocalServer, the last reply of a list is given again once the list is used up.
 */

const EMBEDDINGS_PATH = /\/embeddings$/;

export interface StandInReplies {
  responses: Reply[];
  embeddings: Reply[];
}

export class OpenAiStandIn {
  private constructor(
    private readonly local: LocalServer,
    private readonly replies: StandInReplies,
  ) {}

  static async start(replies: StandInReplies): Promise<OpenAiStandIn> {
    // The server is listening before the object that answers for it exists, so the reply looks
    // it up when a request arrives.
    const started: { standIn?: OpenAiStandIn } = {};
    const local = await LocalServer.answering((response) => started.standIn?.reply(response));
    started.standIn = new OpenAiStandIn(local, {
      responses: [...replies.responses],
      embeddings: [...replies.embeddings],
    });
    return started.standIn;
  }

  get url(): string {
    return this.local.url;
  }

  /** The model's requests, the drafts asked for, oldest first. */
  responsesReceived(): ReceivedRequest[] {
    return this.local.received.filter((request) => !isEmbeddings(request));
  }

  embeddingsReceived(): ReceivedRequest[] {
    return this.local.received.filter(isEmbeddings);
  }

  close(): Promise<void> {
    return this.local.close();
  }

  // The local server records a request before it replies, so the last one recorded is this one.
  private reply(response: ServerResponse): void {
    const request = this.local.received.at(-1);
    const list =
      request && isEmbeddings(request) ? this.replies.embeddings : this.replies.responses;
    const reply = list.length > 1 ? list.shift() : list[0];
    if (!reply) throw new Error("OpenAiStandIn was given no reply for this path");
    reply(response);
  }
}

function isEmbeddings(request: ReceivedRequest): boolean {
  return EMBEDDINGS_PATH.test(request.path ?? "");
}
