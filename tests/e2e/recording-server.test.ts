import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { ModelRequest } from "../../src/model/provider.ts";
import { LocalServer, type Reply, replyWith, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst, TEST_KEY } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import { RecordingServer } from "./support/recording-server.ts";

const REQUEST: ModelRequest = {
  kind: "greeting",
  instructions: "Answer plainly and briefly.",
  input: "Say hello to Jane.",
};
const ANSWER = eventsOfAnAnswer("gpt-5.5", ["Hello", ", Jane."]);

let logFolder: string;
let provider: LocalServer | undefined;
let recorder: RecordingServer | undefined;

beforeEach(() => {
  logFolder = createScratchFolder("recording");
});

afterEach(async () => {
  await recorder?.close();
  await provider?.close();
  recorder = undefined;
  provider = undefined;
  removeScratchFolder(logFolder);
});

/** A recording server in front of a local server that stands for the real provider. */
async function recordingInFrontOf(...replies: Parameters<typeof LocalServer.answering>) {
  provider = await LocalServer.answering(...replies);
  recorder = await RecordingServer.forwardingTo(provider.url);
  return { provider, recorder };
}

describe("the recording server", () => {
  test("forwards each request and hands the streamed answer back whole", async () => {
    const { recorder } = await recordingInFrontOf(replyWithEvents(ANSWER));
    const answer = await handlerAgainst(recorder, logFolder).handler.complete(REQUEST);
    expect(answer.text).toBe("Hello, Jane.");
  });

  test("keeps the request's body and the answer's events, in order", async () => {
    const { provider, recorder } = await recordingInFrontOf(replyWithEvents(ANSWER));
    await handlerAgainst(recorder, logFolder).handler.complete(REQUEST);
    const [exchange] = recorder.exchanges;
    expect(exchange?.request).toEqual({
      method: "POST",
      path: "/responses",
      body: JSON.parse(provider.received[0]?.body ?? ""),
    });
    expect(exchange?.response).toEqual({
      status: 200,
      contentType: "text/event-stream",
      events: ANSWER.map((data) => ({ event: data.type, data })),
    });
  });

  test("passes the key on to the provider, and keeps no header of its own", async () => {
    const { provider, recorder } = await recordingInFrontOf(replyWithEvents(ANSWER));
    await handlerAgainst(recorder, logFolder).handler.complete(REQUEST);
    expect(provider.received[0]?.headers.authorization).toBe(`Bearer ${TEST_KEY}`);
    expect(JSON.stringify(recorder.exchanges)).not.toContain(TEST_KEY);
    expect(JSON.stringify(recorder.exchanges)).not.toMatch(/authorization|headers/i);
  });

  test("keeps a block of the stream that is not an event, such as a comment, as it came", async () => {
    const [first, ...rest] = ANSWER.map(
      (data) => `event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`,
    );
    const withAComment: Reply = (response) => {
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      response.end([first, ": keep-alive\n\n", ...rest].join(""));
    };
    const { recorder } = await recordingInFrontOf(withAComment);
    const answer = await handlerAgainst(recorder, logFolder).handler.complete(REQUEST);
    expect(answer.text).toBe("Hello, Jane.");
    const response = recorder.exchanges[0]?.response;
    const events = response && "events" in response ? response.events : [];
    expect(events[1]).toEqual({ comment: ": keep-alive" });
  });

  test("keeps an answer that is not streamed as its JSON", async () => {
    const refusal = { error: { message: "bad request" } };
    const { recorder } = await recordingInFrontOf(replyWith(400, refusal));
    await handlerAgainst(recorder, logFolder)
      .handler.complete(REQUEST)
      .catch(() => undefined);
    expect(recorder.exchanges[0]?.response).toEqual({
      status: 400,
      contentType: "application/json",
      body: refusal,
    });
  });
});
