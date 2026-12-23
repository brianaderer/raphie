import type { ServerResponse } from "node:http";
import { LocalServer } from "./local-server.ts";
import { embeddingsAnswer } from "./openai-embeddings.ts";

/**
 * A local server that answers an embeddings request in OpenAI's shape with the vector chosen for
 * each text it is sent, looked up by the text itself. So a test can move a text to another place
 * in the request and its vector follows it, as a real embedding model's would.
 */

const MODEL = "text-embedding-3-small";

export class EmbeddingsByText {
  private constructor(
    readonly local: LocalServer,
    private readonly vectorOf: ReadonlyMap<string, number[]>,
  ) {}

  static async start(vectorOf: ReadonlyMap<string, number[]>): Promise<EmbeddingsByText> {
    // The server is listening before the object that answers for it exists, so the reply looks
    // it up when a request arrives.
    const started: { server?: EmbeddingsByText } = {};
    const local = await LocalServer.answering((response) => started.server?.reply(response));
    started.server = new EmbeddingsByText(local, vectorOf);
    return started.server;
  }

  /** The texts of every embeddings request received, one list per request. */
  inputsReceived(): string[][] {
    return this.local.received.map((request) => JSON.parse(request.body).input);
  }

  close(): Promise<void> {
    return this.local.close();
  }

  // The local server records a request before it replies, so the last one recorded is this one.
  // A text no vector was chosen for is refused, as a request the model cannot answer.
  private reply(response: ServerResponse): void {
    const texts = this.inputsReceived().at(-1) ?? [];
    const unknown = texts.find((text) => !this.vectorOf.has(text));
    if (unknown === undefined) {
      const vectors = texts.map((text) => this.vectorOf.get(text) ?? []);
      writeJson(response, 200, embeddingsAnswer(MODEL, vectors));
    } else {
      writeJson(response, 400, { error: { message: `no vector chosen for "${unknown}"` } });
    }
  }
}

function writeJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}
