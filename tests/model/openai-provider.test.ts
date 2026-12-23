import { afterEach, describe, expect, test } from "vitest";
import { readProviderLimits } from "../../src/config/config.ts";
import { AttemptOutcomeKind } from "../../src/events/events.ts";
import type { ModelRequest } from "../../src/model/provider.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../../src/model/providers/openai.ts";
import {
  LocalServers,
  replyAfter,
  replyWith,
  replyWithEvents,
  replyWithEventsThenBreak,
} from "../support/local-server.ts";
import { eventsEndingIn, eventsOfAnAnswer, eventsUntilTheText } from "../support/openai-stream.ts";

const KEY = "test-key-that-must-not-be-logged";
const REQUEST = {
  kind: "greeting",
  instructions: "Answer in five words.",
  input: "Say hello to Jane.",
};
const MARKS = { requestId: "request-1", idempotencyKey: "key-1" };

const servers = new LocalServers();

afterEach(async () => {
  await servers.closeAll();
});

const CACHING_ON = true;
const CACHING_OFF = false;

function providerOf(promptCaching: boolean, baseUrl?: string): OpenAiProvider {
  const limits = readProviderLimits({}, OPENAI_LIMIT_SETTINGS);
  return new OpenAiProvider({ apiKey: KEY, limits, baseUrl, promptCaching });
}

async function providerAnswering(...replies: Parameters<LocalServers["answering"]>) {
  const server = await servers.answering(...replies);
  return { local: server, provider: providerOf(CACHING_ON, server.url) };
}

async function providerWithCachingOffAnswering(...replies: Parameters<LocalServers["answering"]>) {
  const server = await servers.answering(...replies);
  return { local: server, provider: providerOf(CACHING_OFF, server.url) };
}

function attemptWith(provider: OpenAiProvider, handOnToken: (text: string) => void = () => {}) {
  return attemptOf(provider, REQUEST, handOnToken);
}

function attemptOf(
  provider: OpenAiProvider,
  request: ModelRequest,
  handOnToken: (text: string) => void = () => {},
) {
  const [model] = provider.models;
  if (!model) throw new Error("the provider lists no model");
  const context = { ...MARKS, signal: new AbortController().signal, handOnToken };
  return provider.operationFor(model, request).attempt(context);
}

function bodiesReceived(local: { received: { body: string }[] }): string[] {
  return local.received.map((received) => received.body);
}

describe("the OpenAI provider's settings", () => {
  test("lists one model", () => {
    const provider = providerOf(CACHING_ON);
    expect(provider.models).toHaveLength(1);
  });

  test("states no limit of its own but the alert duration, so the rest fall back to the requester's", () => {
    expect(readProviderLimits({}, OPENAI_LIMIT_SETTINGS)).toEqual({
      requestPolicy: {},
      slowAlertMs: 5_000,
    });
  });

  test("holds only the limits its variables set", () => {
    const limits = readProviderLimits({ OPENAI_MAX_ATTEMPTS: "4" }, OPENAI_LIMIT_SETTINGS);
    expect(limits.requestPolicy).toEqual({ maxAttempts: 4 });
  });

  test.each([
    [
      "OPENAI_ATTEMPT_TIMEOUT_MS",
      (limits: ReturnType<typeof readProviderLimits>) => limits.requestPolicy.attemptTimeoutMs,
    ],
    [
      "OPENAI_MAX_ATTEMPTS",
      (limits: ReturnType<typeof readProviderLimits>) => limits.requestPolicy.maxAttempts,
    ],
    [
      "OPENAI_TOTAL_BUDGET_MS",
      (limits: ReturnType<typeof readProviderLimits>) => limits.requestPolicy.totalBudgetMs,
    ],
    [
      "OPENAI_FIRST_BACKOFF_MS",
      (limits: ReturnType<typeof readProviderLimits>) => limits.requestPolicy.firstBackoffMs,
    ],
    ["OPENAI_SLOW_ALERT_MS", (limits: ReturnType<typeof readProviderLimits>) => limits.slowAlertMs],
  ])("%s replaces its own limit and no other", (variable, limitRead) => {
    const limits = readProviderLimits({ [variable]: "7" }, OPENAI_LIMIT_SETTINGS);
    const defaults = readProviderLimits({}, OPENAI_LIMIT_SETTINGS);
    expect(limitRead(limits)).toBe(7);
    const changed = JSON.stringify(limits) === JSON.stringify(defaults);
    expect(changed).toBe(false);
    expect(
      Object.values({ ...limits.requestPolicy, slowAlertMs: limits.slowAlertMs }).filter(
        (value) => value === 7,
      ),
    ).toHaveLength(1);
  });

  test("refuses a limit that is not a whole number, naming the variable", () => {
    expect(() =>
      readProviderLimits({ OPENAI_SLOW_ALERT_MS: "soon" }, OPENAI_LIMIT_SETTINGS),
    ).toThrow(/OPENAI_SLOW_ALERT_MS/);
  });
});

describe("one attempt through the openai package", () => {
  test("posts the model's name, the instructions and the input to the responses endpoint", async () => {
    const { local, provider } = await providerAnswering(
      replyWithEvents(eventsOfAnAnswer("m", ["Hi"])),
    );
    await attemptWith(provider);
    expect(local.received[0]).toMatchObject({ method: "POST", path: "/responses" });
    expect(JSON.parse(local.received[0]?.body ?? "{}")).toEqual({
      model: provider.models[0],
      instructions: REQUEST.instructions,
      input: REQUEST.input,
      stream: true,
      prompt_cache_key: REQUEST.kind,
    });
  });

  test("carries the key as the package sends it, and the request's marks", async () => {
    const { local, provider } = await providerAnswering(
      replyWithEvents(eventsOfAnAnswer("m", ["Hi"])),
    );
    await attemptWith(provider);
    expect(local.received[0]?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(local.received[0]?.headers["idempotency-key"]).toBe(MARKS.idempotencyKey);
    expect(local.received[0]?.headers["x-request-id"]).toBe(MARKS.requestId);
  });

  test("hands each piece of text on as it arrives", async () => {
    const { provider } = await providerAnswering(
      replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane", "."])),
    );
    const tokens: string[] = [];
    await attemptWith(provider, (text) => tokens.push(text));
    expect(tokens).toEqual(["Hello", " Jane", "."]);
  });

  test("answers with the whole response, from which the text can be read", async () => {
    const { provider } = await providerAnswering(
      replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane", "."])),
    );
    const outcome = await attemptWith(provider);
    expect(outcome.kind).toBe(AttemptOutcomeKind.Answered);
    expect(provider.textOf(outcome.body)).toBe("Hello Jane.");
    expect(outcome.body).toMatchObject({ status: "completed", usage: { total_tokens: 27 } });
  });

  test("reports a 503 as unavailable, with the service's body, after exactly one request", async () => {
    const { local, provider } = await providerAnswering(
      replyWith(503, { error: { message: "overloaded" } }),
    );
    const outcome = await attemptWith(provider);
    expect(outcome).toMatchObject({ kind: AttemptOutcomeKind.AnsweredUnavailable, status: 503 });
    expect(outcome.body).toEqual({ message: "overloaded" });
    expect(local.received).toHaveLength(1);
  });

  test("reports a 400 as rejected", async () => {
    const { provider } = await providerAnswering(
      replyWith(400, { error: { message: "no such model" } }),
    );
    expect(await attemptWith(provider)).toMatchObject({
      kind: AttemptOutcomeKind.AnsweredRejected,
      status: 400,
    });
  });

  test("reports a stream that stops before completing as a failed connection", async () => {
    const { provider } = await providerAnswering(
      replyWithEventsThenBreak(eventsUntilTheText("m", ["Hel"])),
    );
    const outcome = await attemptWith(provider);
    expect(outcome.kind).toBe(AttemptOutcomeKind.ConnectionFailed);
  });

  test("reports a stream that ends cleanly without completing as a failed connection", async () => {
    const { provider } = await providerAnswering(replyWithEvents(eventsUntilTheText("m", [])));
    const outcome = await attemptWith(provider);
    expect(outcome.kind).toBe(AttemptOutcomeKind.ConnectionFailed);
  });

  test("reports a response the service says failed as unavailable, keeping its reason and the response", async () => {
    const failed = {
      status: "failed",
      error: { code: "server_error", message: "the model crashed" },
    };
    const { provider } = await providerAnswering(
      replyWithEvents(eventsEndingIn("response.failed", failed)),
    );
    const outcome = await attemptWith(provider);
    expect(outcome.kind).toBe(AttemptOutcomeKind.AnsweredUnavailable);
    expect(outcome.error).toContain("the model crashed");
    expect(outcome.body).toMatchObject(failed);
  });

  test("reports a response cut short by the service as rejected, keeping the reason", async () => {
    const incomplete = {
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
    };
    const { provider } = await providerAnswering(
      replyWithEvents(eventsEndingIn("response.incomplete", incomplete)),
    );
    const outcome = await attemptWith(provider);
    expect(outcome.kind).toBe(AttemptOutcomeKind.AnsweredRejected);
    expect(outcome.error).toContain("max_output_tokens");
    expect(outcome.body).toMatchObject(incomplete);
  });

  test("ends a call that hangs as soon as its signal is aborted", async () => {
    const { provider } = await providerAnswering(
      replyAfter(5_000, replyWithEvents(eventsOfAnAnswer("m", ["late"]))),
    );
    const [model = ""] = provider.models;
    const ending = new AbortController();
    const context = { ...MARKS, signal: ending.signal, handOnToken: () => {} };
    const started = Date.now();
    const attempt = provider.operationFor(model, REQUEST).attempt(context);
    setTimeout(() => ending.abort(), 100);
    expect((await attempt).kind).toBe(AttemptOutcomeKind.TimedOut);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("reports an attempt whose signal is aborted as timed out", async () => {
    const { provider } = await providerAnswering(replyWithEventsThenBreak([]));
    const [model = ""] = provider.models;
    const context = { ...MARKS, signal: AbortSignal.abort(), handOnToken: () => {} };
    const outcome = await provider.operationFor(model, REQUEST).attempt(context);
    expect(outcome.kind).toBe(AttemptOutcomeKind.TimedOut);
  });

  test("describes what it sends without the key", async () => {
    const provider = providerOf(CACHING_ON);
    const described = provider.operationFor("m", REQUEST).describe(MARKS);
    expect(described).toMatchObject({
      provider: "openai",
      model: "m",
      body: { instructions: REQUEST.instructions, input: REQUEST.input },
    });
    expect(JSON.stringify(described)).not.toContain(KEY);
  });
});

describe("reading the text out of a response", () => {
  test("a response with no text gives an empty string", () => {
    const provider = providerOf(CACHING_ON);
    expect(provider.textOf({ output: [{ type: "reasoning" }] })).toBe("");
    expect(provider.textOf(undefined)).toBe("");
  });
});

describe("what the OpenAI provider says it sent", () => {
  test("is the body that reached the service, and the marks it went out with", async () => {
    const { provider, local } = await providerAnswering(
      replyWithEvents(eventsOfAnAnswer("m", ["Hi"])),
    );
    await attemptWith(provider);
    const [model] = provider.models;
    const described = provider.operationFor(model ?? "", REQUEST).describe(MARKS);
    expect(described.body).toEqual(JSON.parse(local.received[0]?.body ?? "{}"));
    expect(described.headers).toEqual({
      "X-Request-Id": local.received[0]?.headers["x-request-id"],
      "Idempotency-Key": local.received[0]?.headers["idempotency-key"],
    });
  });
});

describe("prompt caching", () => {
  const OTHER_INPUT = { ...REQUEST, input: "Say hello to Sam, who joined this week." };
  const OTHER_KIND = { ...REQUEST, kind: "follow-up" };
  const ANSWER = () => replyWithEvents(eventsOfAnAnswer("m", ["Hi"]));

  test("two requests of one kind send the same bytes up to the input, with the instructions ahead of it", async () => {
    const { local, provider } = await providerAnswering(ANSWER(), ANSWER());
    await attemptOf(provider, REQUEST);
    await attemptOf(provider, OTHER_INPUT);
    const [first = "", second = ""] = bodiesReceived(local);
    const openingOf = (body: string) => body.slice(0, body.indexOf('"input"'));
    expect(openingOf(first)).toContain(JSON.stringify(REQUEST.instructions));
    expect(openingOf(first)).toBe(openingOf(second));
  });

  test("the cache key is the same for two requests of one kind", async () => {
    const { local, provider } = await providerAnswering(ANSWER(), ANSWER());
    await attemptOf(provider, REQUEST);
    await attemptOf(provider, OTHER_INPUT);
    const keys = bodiesReceived(local).map((body) => JSON.parse(body).prompt_cache_key);
    expect(keys[0]).toEqual(expect.any(String));
    expect(keys[1]).toBe(keys[0]);
  });

  test("the cache key differs between kinds", async () => {
    const { local, provider } = await providerAnswering(ANSWER(), ANSWER());
    await attemptOf(provider, REQUEST);
    await attemptOf(provider, OTHER_KIND);
    const keys = bodiesReceived(local).map((body) => JSON.parse(body).prompt_cache_key);
    expect(keys[1]).not.toBe(keys[0]);
  });

  test("switched off, a request carries no cache key and is otherwise the same", async () => {
    const { local, provider } = await providerWithCachingOffAnswering(ANSWER());
    await attemptOf(provider, REQUEST);
    expect(JSON.parse(local.received[0]?.body ?? "{}")).toEqual({
      model: provider.models[0],
      instructions: REQUEST.instructions,
      input: REQUEST.input,
      stream: true,
    });
  });

  test("the provider says whether its caching is on", () => {
    expect(providerOf(CACHING_ON).promptCaching).toBe(true);
    expect(providerOf(CACHING_OFF).promptCaching).toBe(false);
  });

  test("reads the input tokens served from the cache out of a real response's shape", async () => {
    const { provider } = await providerAnswering(
      replyWithEvents(eventsOfAnAnswer("m", ["Hi"], { cachedTokens: 1_152 })),
    );
    const outcome = await attemptWith(provider);
    expect(provider.cachedInputTokensOf(outcome.body)).toBe(1_152);
  });

  test("reads no figure out of a response that reports no usage", () => {
    expect(providerOf(CACHING_ON).cachedInputTokensOf({ output: [] })).toBeUndefined();
    expect(providerOf(CACHING_ON).cachedInputTokensOf(undefined)).toBeUndefined();
  });
});
