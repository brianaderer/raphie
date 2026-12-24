import {
  createServer,
  type IncomingHttpHeaders,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";

export interface ReceivedRequest {
  method: string | undefined;
  path: string | undefined;
  headers: IncomingHttpHeaders;
  body: string;
}

/** What the server does with one request. */
export type Reply = (response: ServerResponse) => void;

export function replyWith(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Reply {
  return (response) => {
    response.writeHead(status, { "Content-Type": "application/json", ...headers });
    response.end(typeof body === "string" ? body : JSON.stringify(body));
  };
}

/** Answers with a stream of server-sent events, one per item given. */
export function replyWithEvents(events: readonly { type: string }[]): Reply {
  return (response) => {
    writeEvents(response, events);
    response.end();
  };
}

/** Sends the first events of a stream, then drops the connection. */
export function replyWithEventsThenBreak(events: readonly { type: string }[]): Reply {
  return (response) => {
    writeEvents(response, events);
    setTimeout(() => response.destroy(), 30);
  };
}

function writeEvents(response: ServerResponse, events: readonly { type: string }[]): void {
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  for (const event of events)
    response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
}

export function replyAfter(delayMs: number, reply: Reply): Reply {
  return (response) => {
    setTimeout(() => reply(response), delayMs);
  };
}

/**
 * A real HTTP server on a local port. It answers each request with the next reply in the list,
 * and the last reply again once the list is used up. It records everything it receives.
 */
export class LocalServer {
  readonly received: ReceivedRequest[] = [];
  private readonly server: Server;

  private constructor(private readonly replies: Reply[]) {
    this.server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
      });
      request.on("end", () => {
        this.received.push({
          method: request.method,
          path: request.url,
          headers: request.headers,
          body,
        });
        this.nextReply()(response);
      });
    });
  }

  static async answering(...replies: Reply[]): Promise<LocalServer> {
    const local = new LocalServer(replies);
    await new Promise<void>((resolve) => local.server.listen(0, "127.0.0.1", resolve));
    return local;
  }

  get url(): string {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
  }

  async close(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }

  private nextReply(): Reply {
    return nextReplyFrom(this.replies, "LocalServer");
  }
}

/**
 * Takes the next reply off the list, keeping the last for every request after the list is used
 * up. Raises, naming the server, when the list is empty.
 */
export function nextReplyFrom(replies: Reply[], server: string): Reply {
  const reply = replies.length > 1 ? replies.shift() : replies[0];
  if (reply === undefined) throw new Error(`${server} was given no reply`);
  return reply;
}

/** Starts local servers for a test and closes every one of them when the test is over. */
export class LocalServers {
  private readonly open: LocalServer[] = [];

  async answering(...replies: Reply[]): Promise<LocalServer> {
    const server = await LocalServer.answering(...replies);
    this.open.push(server);
    return server;
  }

  async closeAll(): Promise<void> {
    await Promise.all(this.open.splice(0).map((server) => server.close()));
  }
}
