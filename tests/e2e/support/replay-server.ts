import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { isDeepStrictEqual } from "node:util";
import { firstDifference } from "./first-difference.ts";
import { parsedOrAsIs, readBody } from "./http-body.ts";
import type {
  RecordedEvent,
  RecordedExchange,
  RecordedRequest,
  RecordedResponse,
} from "./recording.ts";

/** The recording a replay server plays, and where it came from, for the messages it gives. */
export interface ReplayParts {
  caseName: string;
  file: string;
  exchanges: RecordedExchange[];
}

/** The program's requests are no longer the ones recorded, or not all of them were sent. */
export class StaleRecordingError extends Error {}

// Not one the requester retries (src/requester/attempt.ts), so a miss ends the run at once.
const NO_RECORDING_STATUS = 404;

/**
 * A local server that answers in the provider's wire shape from a recording, and nothing else
 * (plans/16-end-to-end-tests.md, Edge contracts). It has no address to forward to: a request
 * that matches no recording is answered 404 and kept, never sent onward.
 */
export class ReplayServer {
  /** Every request received, matched or not, in the order they came. */
  readonly requests: RecordedRequest[] = [];
  private readonly server: Server;
  private readonly served = new Set<number>();
  private readonly unmatched: RecordedRequest[] = [];

  private constructor(private readonly parts: ReplayParts) {
    this.server = createServer((request, response) => {
      readBody(request).then((body) => this.answer(request, body, response));
    });
  }

  static async serving(parts: ReplayParts): Promise<ReplayServer> {
    const replay = new ReplayServer(parts);
    await new Promise<void>((resolve) => replay.server.listen(0, "127.0.0.1", resolve));
    return replay;
  }

  get url(): string {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
  }

  get requestsReceived(): number {
    return this.requests.length;
  }

  /** Throws, saying what changed, unless every request matched and every exchange was asked for. */
  checkTheRunMatchedTheRecording(): void {
    const [first] = this.unmatched;
    if (first !== undefined) throw new StaleRecordingError(this.describeMiss(first));
    const neverAsked = this.parts.exchanges.length - this.served.size;
    if (neverAsked > 0) throw new StaleRecordingError(this.describeExchangesNeverAsked(neverAsked));
  }

  async close(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }

  private answer(request: IncomingMessage, body: string, response: ServerResponse): void {
    const sent = {
      method: request.method ?? "",
      path: request.url ?? "",
      body: parsedOrAsIs(body),
    };
    this.requests.push(sent);
    const index = this.parts.exchanges.findIndex(
      (exchange, at) => !this.served.has(at) && isSameRequest(exchange.request, sent),
    );
    const exchange = this.parts.exchanges[index];
    if (exchange === undefined) {
      this.unmatched.push(sent);
      answerNoRecording(response);
      return;
    }
    this.served.add(index);
    answerAsRecorded(response, exchange.response);
  }

  private describeMiss(sent: RecordedRequest): string {
    const lines = [
      `No recording matches a request the program sent, in the case "${this.parts.caseName}".`,
      `The request: ${sent.method} ${sent.path}`,
      ...this.describeNearest(sent),
      ...this.howToRecordAgain(),
    ];
    return lines.join("\n");
  }

  private describeNearest(sent: RecordedRequest): string[] {
    const index = this.nearestUnservedIndex(sent);
    const nearest = this.parts.exchanges[index];
    if (nearest === undefined) return [`${this.parts.file} holds no exchange left to match it.`];
    const difference = firstDifference(nearest.request.body, sent.body);
    return [
      `The nearest recording, exchange ${index + 1} of ${this.parts.file}, first differs at ${difference.path}:`,
      `  recorded: ${difference.recorded}`,
      `  sent:     ${difference.sent}`,
    ];
  }

  /** The first exchange not yet served with the same path, or the first not yet served. */
  private nearestUnservedIndex(sent: RecordedRequest): number {
    const unserved = this.parts.exchanges
      .map((exchange, index) => ({ exchange, index }))
      .filter(({ index }) => !this.served.has(index));
    const samePath = unserved.find(({ exchange }) => exchange.request.path === sent.path);
    return (samePath ?? unserved[0])?.index ?? -1;
  }

  private describeExchangesNeverAsked(count: number): string {
    const lines = [
      `In the case "${this.parts.caseName}", ${count} recorded exchange(s) of ${this.parts.file} were never asked for: the program sent fewer requests than were recorded.`,
      ...this.howToRecordAgain(),
    ];
    return lines.join("\n");
  }

  private howToRecordAgain(): string[] {
    return [
      "If the program's requests changed on purpose, record the case again (it needs OPENAI_API_KEY and the network):",
      `  npm run test:e2e:record -- -t "${this.parts.caseName}"`,
    ];
  }
}

function isSameRequest(recorded: RecordedRequest, sent: RecordedRequest): boolean {
  return (
    recorded.method === sent.method &&
    recorded.path === sent.path &&
    isDeepStrictEqual(recorded.body, sent.body)
  );
}

function answerNoRecording(response: ServerResponse): void {
  response.writeHead(NO_RECORDING_STATUS, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ error: { message: "No recording matches this request." } }));
}

function answerAsRecorded(response: ServerResponse, recorded: RecordedResponse): void {
  response.writeHead(recorded.status, { "Content-Type": recorded.contentType });
  if ("events" in recorded) {
    for (const block of recorded.events) response.write(serverSentBlock(block));
    response.end();
    return;
  }
  response.end(typeof recorded.body === "string" ? recorded.body : JSON.stringify(recorded.body));
}

function serverSentBlock(block: RecordedEvent): string {
  if ("comment" in block) return `${block.comment}\n\n`;
  const named = block.event === undefined ? "" : `event: ${block.event}\n`;
  const data = typeof block.data === "string" ? block.data : JSON.stringify(block.data);
  return `${named}data: ${data}\n\n`;
}
