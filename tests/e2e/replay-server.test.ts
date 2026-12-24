import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { ModelRequest } from "../../src/model/provider.ts";
import { LocalServer, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import type { RecordedExchange } from "./support/recording.ts";
import { ReplayServer, StaleRecordingError } from "./support/replay-server.ts";

const REQUEST: ModelRequest = {
  kind: "greeting",
  instructions: "Answer plainly and briefly.",
  input: "Say hello to Jane.",
};
const RECORDING_FILE = "tests/e2e/recordings/greeting.json";

let logFolder: string;
let replay: ReplayServer | undefined;

beforeEach(() => {
  logFolder = createScratchFolder("replay");
});

afterEach(async () => {
  await replay?.close();
  replay = undefined;
  removeScratchFolder(logFolder);
});

/** The body the real provider sends for a request, caught by a local server. */
async function bodySentFor(request: ModelRequest): Promise<unknown> {
  const catcher = await LocalServer.answering(replyWithEvents(eventsOfAnAnswer("m", ["Hi"])));
  try {
    await handlerAgainst(catcher, logFolder).handler.complete(request);
    return JSON.parse(catcher.received[0]?.body ?? "");
  } finally {
    await catcher.close();
  }
}

async function exchangeAnswering(request: ModelRequest, text: string): Promise<RecordedExchange> {
  const events = eventsOfAnAnswer("gpt-5.5", [text]).map((data) => ({ event: data.type, data }));
  return {
    request: { method: "POST", path: "/responses", body: await bodySentFor(request) },
    response: { status: 200, contentType: "text/event-stream", events },
  };
}

async function replaying(...exchanges: RecordedExchange[]): Promise<ReplayServer> {
  replay = await ReplayServer.serving({ caseName: "greeting", file: RECORDING_FILE, exchanges });
  return replay;
}

describe("the replay server", () => {
  test("answers a request whose body equals the recorded one with the recorded answer", async () => {
    const server = await replaying(await exchangeAnswering(REQUEST, "Hello, Jane."));
    const answer = await handlerAgainst(server, logFolder).handler.complete(REQUEST);
    expect(answer.text).toBe("Hello, Jane.");
    expect(() => server.checkTheRunMatchedTheRecording()).not.toThrow();
  });

  test("writes a recorded comment back into the stream, and the answer still reads whole", async () => {
    const exchange = await exchangeAnswering(REQUEST, "Hello, Jane.");
    const events = "events" in exchange.response ? exchange.response.events : [];
    events.splice(1, 0, { comment: ": keep-alive" });
    const server = await replaying(exchange);
    const answer = await handlerAgainst(server, logFolder).handler.complete(REQUEST);
    expect(answer.text).toBe("Hello, Jane.");
    expect(server.requestsReceived).toBe(1);
  });

  test("takes no account of headers: the key, the request's marks and the package's own", async () => {
    const exchange = await exchangeAnswering(REQUEST, "Hello, Jane.");
    const server = await replaying(exchange);
    const answer = await fetch(`${server.url}responses`, {
      method: "POST",
      headers: {
        Authorization: "Bearer another-key",
        "Idempotency-Key": "another-mark",
        "X-Stainless-Os": "Linux",
      },
      body: JSON.stringify(exchange.request.body),
    });
    expect(answer.status).toBe(200);
  });

  test("answers a request that matches nothing with 404, which the requester does not retry", async () => {
    const server = await replaying(await exchangeAnswering(REQUEST, "Hello, Jane."));
    const changed = { ...REQUEST, instructions: "Answer plainly and kindly." };
    await expect(handlerAgainst(server, logFolder).handler.complete(changed)).rejects.toThrow();
    expect(server.requestsReceived).toBe(1);
  });

  test("names the request, where it first differs, and the command to record again", async () => {
    const server = await replaying(await exchangeAnswering(REQUEST, "Hello, Jane."));
    const changed = { ...REQUEST, instructions: "Answer plainly and kindly." };
    await handlerAgainst(server, logFolder)
      .handler.complete(changed)
      .catch(() => undefined);
    expect(() => server.checkTheRunMatchedTheRecording()).toThrow(StaleRecordingError);
    const message = messageOf(() => server.checkTheRunMatchedTheRecording());
    expect(message).toContain("POST /responses");
    expect(message).toContain(`exchange 1 of ${RECORDING_FILE}`);
    expect(message).toContain("body.instructions");
    expect(message).toContain('"Answer plainly and briefly."');
    expect(message).toContain('"Answer plainly and kindly."');
    expect(message).toContain('npm run test:e2e:record -- -t "greeting"');
  });

  test("serves equal requests the recorded answers in order, each once", async () => {
    const server = await replaying(
      await exchangeAnswering(REQUEST, "First."),
      await exchangeAnswering(REQUEST, "Second."),
    );
    const { handler } = handlerAgainst(server, logFolder);
    expect((await handler.complete(REQUEST)).text).toBe("First.");
    expect((await handler.complete(REQUEST)).text).toBe("Second.");
    await expect(handler.complete(REQUEST)).rejects.toThrow();
    expect(() => server.checkTheRunMatchedTheRecording()).toThrow(StaleRecordingError);
  });

  test("keeps every request it received, matched or not, in the order they came", async () => {
    const server = await replaying(await exchangeAnswering(REQUEST, "Hello, Jane."));
    const { handler } = handlerAgainst(server, logFolder);
    await handler.complete(REQUEST);
    const other = { ...REQUEST, input: "Say hello to Ravi." };
    await handler.complete(other).catch(() => undefined);
    expect(server.requests.map((request) => request.body)).toEqual([
      await bodySentFor(REQUEST),
      await bodySentFor(other),
    ]);
  });

  test("counts a recorded exchange the program never asked for as a change", async () => {
    const server = await replaying(
      await exchangeAnswering(REQUEST, "First."),
      await exchangeAnswering(REQUEST, "Second."),
    );
    await handlerAgainst(server, logFolder).handler.complete(REQUEST);
    expect(() => server.checkTheRunMatchedTheRecording()).toThrow(/1 recorded exchange.* never/);
  });
});

function messageOf(action: () => void): string {
  try {
    action();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("it did not throw");
}
