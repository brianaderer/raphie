import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { parsedOrAsIs, readBody } from "./http-body.ts";
import type { RecordedEvent, RecordedExchange, RecordedResponse } from "./recording.ts";

// Hop-by-hop headers, and the ones fetch sets for itself. Encoding is left out so the answer
// comes back as plain text that can be kept.
const HEADERS_NOT_FORWARDED = new Set([
  "host",
  "connection",
  "content-length",
  "accept-encoding",
  "transfer-encoding",
]);
const EVENT_STREAM = "text/event-stream";

/**
 * A local server that forwards every request to the real provider, hands the answer back as it
 * streams, and keeps each exchange, without its headers (plans/16-end-to-end-tests.md, Record).
 */
export class RecordingServer {
  readonly exchanges: RecordedExchange[] = [];
  private readonly server: Server;

  private constructor(private readonly upstream: string) {
    this.server = createServer((request, response) => {
      readBody(request)
        .then((body) => this.forward(request, body, response))
        .catch((error: unknown) => response.destroy(error as Error));
    });
  }

  /** `upstream` is the provider's address, as `https://api.openai.com/v1`. */
  static async forwardingTo(upstream: string): Promise<RecordingServer> {
    const recorder = new RecordingServer(upstream.replace(/\/$/, ""));
    await new Promise<void>((resolve) => recorder.server.listen(0, "127.0.0.1", resolve));
    return recorder;
  }

  get url(): string {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
  }

  async close(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }

  private async forward(request: IncomingMessage, body: string, response: ServerResponse) {
    const method = request.method ?? "GET";
    const path = request.url ?? "/";
    const answer = await fetch(`${this.upstream}${path}`, {
      method,
      headers: forwardedHeaders(request),
      body: method === "GET" ? undefined : body,
    });
    const contentType = answer.headers.get("content-type") ?? "";
    response.writeHead(answer.status, { "Content-Type": contentType });
    const text = await passOnAndKeep(answer, response);
    this.exchanges.push({
      request: { method, path, body: parsedOrAsIs(body) },
      response: recordedResponse(answer.status, contentType, text),
    });
  }
}

function forwardedHeaders(request: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(request.headers)) {
    if (HEADERS_NOT_FORWARDED.has(name) || value === undefined) continue;
    headers[name] = Array.isArray(value) ? value.join(", ") : value;
  }
  return headers;
}

/** Writes each piece to the program as it arrives, and answers with the whole text. */
async function passOnAndKeep(answer: Response, response: ServerResponse): Promise<string> {
  const decoder = new TextDecoder();
  let text = "";
  if (answer.body) {
    for await (const piece of answer.body) {
      response.write(piece);
      text += decoder.decode(piece, { stream: true });
    }
  }
  response.end();
  return text + decoder.decode();
}

function recordedResponse(status: number, contentType: string, text: string): RecordedResponse {
  if (contentType.startsWith(EVENT_STREAM)) return { status, contentType, events: eventsIn(text) };
  return { status, contentType, body: parsedOrAsIs(text) };
}

/** The server-sent events in a stream's text, each with its name and its data. */
function eventsIn(text: string): RecordedEvent[] {
  const blocks = text.replaceAll("\r\n", "\n").split("\n\n");
  return blocks.filter((block) => block.trim() !== "").map(eventOf);
}

/** An event by its name and data; a block with no data line, such as a comment, as its text. */
function eventOf(block: string): RecordedEvent {
  const lines = block.split("\n");
  if (!lines.some((line) => line.startsWith("data:"))) return { comment: block };
  const event = lines
    .find((line) => line.startsWith("event:"))
    ?.slice("event:".length)
    .trim();
  const data = lines
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).trimStart())
    .join("\n");
  return event === undefined ? { data: parsedOrAsIs(data) } : { event, data: parsedOrAsIs(data) };
}
