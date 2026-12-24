import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Alerter, AlertKind } from "../../src/alerts/alerter.ts";
import { LogLevel, type ProviderLimits } from "../../src/config/config.ts";
import { EventName, type RequestEvent } from "../../src/events/events.ts";
import { createLogger, type Logger } from "../../src/logger/logger.ts";
import { FirstCandidateChooser, NoModelAvailableError } from "../../src/model/chooser.ts";
import {
  type FinishedEmbeddingCall,
  ModelEmbeddingsMissingError,
} from "../../src/model/embeddings.ts";
import { ModelRequestHandler } from "../../src/model/handler.ts";
import { OpenAiProvider } from "../../src/model/providers/openai.ts";
import { ModelCallTally } from "../../src/model/tally.ts";
import {
  createRequester,
  RequestBudgetSpentError,
  RequestRejectedError,
} from "../../src/requester/requester.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServers, replyAfter, replyWith } from "../support/local-server.ts";
import { embeddingsAnswer } from "../support/openai-embeddings.ts";
import { RememberingChannel } from "../support/remembering-channel.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const KEY = "test-key-that-must-not-be-logged";
const TEXTS = ["The body of an email.", "What the model was told of the company."];
const VECTORS = [
  [0.125, -0.25, 0.5],
  [0.75, 0.0625, -0.875],
];
// The requester's own policy allows one attempt; the provider's allows three. A retry therefore
// proves the provider's limits were the ones used.
const REQUESTER_POLICY = {
  attemptTimeoutMs: 2_000,
  maxAttempts: 1,
  totalBudgetMs: 5_000,
  firstBackoffMs: 10,
};
const PROVIDER_LIMITS: ProviderLimits = {
  requestPolicy: { ...REQUESTER_POLICY, maxAttempts: 3 },
  slowAlertMs: 100,
};
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
const REFUSED = replyWith(400, { error: { message: "no such model" } });
const ANSWERED = replyWith(200, embeddingsAnswer("text-embedding-3-small", VECTORS));

let scratch: string;
let logger: Logger;
let tally: ModelCallTally;
let alerts: RememberingChannel;
const servers = new LocalServers();

beforeEach(() => {
  scratch = createScratchFolder("handler-embeddings");
  logger = createLogger({ directory: scratch, leastLevel: LogLevel.Trace, secretValues: [] });
  tally = new ModelCallTally({ directory: scratch });
  alerts = new RememberingChannel();
});

afterEach(async () => {
  await servers.closeAll();
  removeScratchFolder(scratch);
});

function handlerOver(providers: OpenAiProvider[]): ModelRequestHandler {
  return new ModelRequestHandler({
    providers,
    chooser: new FirstCandidateChooser(),
    tally,
    alerter: new Alerter([alerts], logger),
    requester: createRequester({ logger, policy: REQUESTER_POLICY }),
  });
}

async function handlerAnswering(...replies: Parameters<LocalServers["answering"]>) {
  const server = await servers.answering(...replies);
  const provider = new OpenAiProvider({
    apiKey: KEY,
    limits: PROVIDER_LIMITS,
    baseUrl: server.url,
    promptCaching: true,
  });
  return { local: server, provider, handler: handlerOver([provider]) };
}

function sentModel(local: { received: { body: string }[] }): unknown {
  return JSON.parse(local.received[0]?.body ?? "{}").model;
}

describe("embeddings", () => {
  test("return one vector per text, naming the provider and the embedding model", async () => {
    const { handler } = await handlerAnswering(ANSWERED);
    const answer = await handler.embed(TEXTS);
    expect(answer).toMatchObject({
      vectors: VECTORS,
      provider: "openai",
      model: "text-embedding-3-small",
    });
    expect(answer.attempts).toHaveLength(1);
  });

  test("carry the duration of the request, from the first attempt sent to the last answered", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, replyAfter(60, ANSWERED));
    const answer = await handler.embed(TEXTS);
    const first = answer.attempts[0]?.sentAt.getTime() ?? 0;
    const last = answer.attempts.at(-1)?.answeredAt.getTime() ?? 0;
    expect(answer.durationMs).toBe(last - first);
    expect(answer.durationMs).toBeGreaterThanOrEqual(60);
  });

  test("are asked of the embedding model, never of the model that writes", async () => {
    const { handler, local } = await handlerAnswering(ANSWERED);
    await handler.embed(TEXTS);
    expect(sentModel(local)).toBe("text-embedding-3-small");
  });

  test("leave a completion to the model that writes, never the embedding model", async () => {
    const { handler, local, provider } = await handlerAnswering(REFUSED);
    await failureOf(handler.complete({ kind: "hello", instructions: "Answer.", input: "Hello." }));
    expect(sentModel(local)).toBe(provider.models[0]);
  });

  test("are retried under the provider's limits, not the requester's own", async () => {
    const { handler, local } = await handlerAnswering(UNAVAILABLE, ANSWERED);
    const answer = await handler.embed(TEXTS);
    expect(answer.vectors).toEqual(VECTORS);
    expect(answer.attempts.map((attempt) => attempt.status)).toEqual([503, 200]);
    expect(local.received).toHaveLength(2);
  });

  test("fail when attempts run out, carrying each one", async () => {
    const { handler, local } = await handlerAnswering(UNAVAILABLE);
    const failure = (await failureOf(handler.embed(TEXTS))) as RequestBudgetSpentError;
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.attempts.map((attempt) => attempt.status)).toEqual([503, 503, 503]);
    expect(local.received).toHaveLength(3);
  });

  test("a rejected request fails at once, carrying its attempt, and is not repeated", async () => {
    const { handler, local } = await handlerAnswering(REFUSED);
    const failure = (await failureOf(handler.embed(TEXTS))) as RequestRejectedError;
    expect(failure).toBeInstanceOf(RequestRejectedError);
    expect(failure.attempts.map((attempt) => attempt.status)).toEqual([400]);
    expect(local.received).toHaveLength(1);
  });

  test("fail when the answer holds fewer vectors than texts, carrying the attempts", async () => {
    const short = replyWith(200, embeddingsAnswer("m", VECTORS.slice(0, 1)));
    const { handler } = await handlerAnswering(short);
    const failure = (await failureOf(handler.embed(TEXTS))) as ModelEmbeddingsMissingError;
    expect(failure).toBeInstanceOf(ModelEmbeddingsMissingError);
    expect(failure.message).toContain("1 vector(s) for 2 text(s)");
    expect(failure.attempts).toHaveLength(1);
  });

  test("fail before any request when no provider offers an embedding model", async () => {
    expect(await failureOf(handlerOver([]).embed(TEXTS))).toBeInstanceOf(NoModelAvailableError);
  });
});

describe("what the handler keeps of embeddings", () => {
  test("every attempt is in the tally under the embedding model, with its outcome", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, ANSWERED);
    await handler.embed(TEXTS);
    expect(tally.figuresFor("openai", "text-embedding-3-small")).toMatchObject({
      calls: 2,
      failures: 1,
    });
  });

  test("the log holds every text and every vector whole, and never the key", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, ANSWERED);
    await handler.embed(TEXTS);
    const logged = readFileSync(logger.filePath, "utf8");
    for (const text of TEXTS) expect(logged).toContain(text);
    for (const vector of VECTORS) expect(logged).toContain(JSON.stringify(vector));
    expect(logged).toContain("overloaded");
    expect(logged).not.toContain(KEY);
  });

  test("a failed attempt raises a Failed alert naming the provider and the embedding model", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, ANSWERED);
    await handler.embed(TEXTS);
    expect(alerts.delivered).toMatchObject([
      { kind: AlertKind.Failed, source: "model", subject: "openai text-embedding-3-small" },
    ]);
  });

  test("an attempt over the provider's slow limit raises a Slow alert", async () => {
    const { handler } = await handlerAnswering(replyAfter(250, ANSWERED));
    await handler.embed(TEXTS);
    expect(alerts.delivered).toMatchObject([{ kind: AlertKind.Slow }]);
  });

  test("a quick success raises nothing", async () => {
    const { handler } = await handlerAnswering(ANSWERED);
    await handler.embed(TEXTS);
    expect(alerts.delivered).toEqual([]);
  });
});

describe("the events of embeddings", () => {
  test("reach the caller in order, with no tokens, since the answer is not streamed", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, ANSWERED);
    const events: RequestEvent[] = [];
    await handler.embed(TEXTS, { onEvent: (event) => events.push(event) });
    expect(events.map((event) => event.name)).toEqual([
      EventName.RequestStarted,
      EventName.AttemptStarted,
      EventName.AttemptAnswered,
      EventName.RetryScheduled,
      EventName.AttemptStarted,
      EventName.AttemptAnswered,
      EventName.RequestSucceeded,
    ]);
  });
});

describe("a finished embeddings call", () => {
  function remembering() {
    const finished: FinishedEmbeddingCall[] = [];
    const onCallFinished = async (call: FinishedEmbeddingCall) => {
      finished.push(call);
    };
    return { finished, onCallFinished };
  }

  test("is handed to the caller once, with the provider, the model, the texts and every attempt", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, ANSWERED);
    const { finished, onCallFinished } = remembering();
    await handler.embed(TEXTS, { onCallFinished });
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({
      provider: "openai",
      model: "text-embedding-3-small",
      texts: TEXTS,
    });
    expect(finished[0]?.attempts.map((attempt) => attempt.status)).toEqual([503, 200]);
  });

  test("is handed over with exactly the body that reached the service", async () => {
    const { handler, local } = await handlerAnswering(ANSWERED);
    const { finished, onCallFinished } = remembering();
    await handler.embed(TEXTS, { onCallFinished });
    expect(finished[0]?.sent.body).toEqual(JSON.parse(local.received[0]?.body ?? "{}"));
  });

  test("is handed over with every attempt when the request fails", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE);
    const { finished, onCallFinished } = remembering();
    const failure = await failureOf(handler.embed(TEXTS, { onCallFinished }));
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(finished[0]?.attempts.map((attempt) => attempt.status)).toEqual([503, 503, 503]);
  });

  test("is handed over with its attempt when the answer holds too few vectors", async () => {
    const short = replyWith(200, embeddingsAnswer("m", VECTORS.slice(0, 1)));
    const { handler } = await handlerAnswering(short);
    const { finished, onCallFinished } = remembering();
    await failureOf(handler.embed(TEXTS, { onCallFinished }));
    expect(finished[0]?.attempts).toHaveLength(1);
  });

  test("that cannot be kept fails the request with the reason", async () => {
    const { handler } = await handlerAnswering(ANSWERED);
    const cannotKeep = new Error("the database is unreachable");
    const onCallFinished = async () => {
      throw cannotKeep;
    };
    expect(await failureOf(handler.embed(TEXTS, { onCallFinished }))).toBe(cannotKeep);
  });
});
