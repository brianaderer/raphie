import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { ReceivedRequest, Reply } from "./local-server.ts";
import { embeddingsAnswer } from "./openai-embeddings.ts";

/**
 * A stand-in for OpenAI on this machine, at one address as the real API is: a request to
 * `/responses` is answered with the next writing reply in its list (the last again once the list
 * is used up), and a request to `/embeddings` with one vector per text, worked out from the text
 * itself so that related texts point in related directions. Embedding replies can be given in a
 * list as well, to make an embedding request fail. Every request is recorded.
 */

const WRITING_PATH = "/responses";
const EMBEDDING_PATH = "/embeddings";
const EMBEDDING_MODEL = "text-embedding-3-small";
const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

export interface ModelStandInReplies {
  writing: Reply[];
  /** Absent: every embedding request is answered with vectors. */
  embedding?: Reply[];
}

export class ModelStandIn {
  readonly received: ReceivedRequest[] = [];
  private readonly server: Server;

  private constructor(private readonly replies: ModelStandInReplies) {
    this.server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
      });
      request.on("end", () => {
        const received = {
          method: request.method,
          path: request.url,
          headers: request.headers,
          body,
        };
        this.received.push(received);
        this.reply(received, response);
      });
    });
  }

  static async start(replies: ModelStandInReplies): Promise<ModelStandIn> {
    const standIn = new ModelStandIn(replies);
    await new Promise<void>((resolve) => standIn.server.listen(0, "127.0.0.1", resolve));
    return standIn;
  }

  get url(): string {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
  }

  /** The bodies of the writing requests received, as the provider sent them. */
  writingRequests(): { instructions: string; input: string }[] {
    return this.received
      .filter((each) => each.path === WRITING_PATH)
      .map((each) => JSON.parse(each.body));
  }

  /** The texts of each embedding request received, one list per request. */
  embeddingInputs(): string[][] {
    return this.received
      .filter((each) => each.path === EMBEDDING_PATH)
      .map((each) => JSON.parse(each.body).input);
  }

  async close(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }

  private reply(received: ReceivedRequest, response: ServerResponse): void {
    if (received.path !== EMBEDDING_PATH) {
      nextOf(this.replies.writing)(response);
      return;
    }
    if (this.replies.embedding !== undefined) {
      nextOf(this.replies.embedding)(response);
      return;
    }
    const texts: string[] = JSON.parse(received.body).input;
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(embeddingsAnswer(EMBEDDING_MODEL, texts.map(vectorOfText))));
  }
}

/** The next reply, keeping the last for every request after the list is used up. */
function nextOf(replies: Reply[]): Reply {
  const reply = replies.length > 1 ? replies.shift() : replies[0];
  if (reply === undefined) throw new Error("ModelStandIn was given no reply");
  return reply;
}

/** How often each letter appears, and a constant, so that no text has a vector of zero length. */
function vectorOfText(text: string): number[] {
  const letters = text.toLowerCase();
  return [...ALPHABET].map((letter) => letters.split(letter).length - 1).concat(1);
}
