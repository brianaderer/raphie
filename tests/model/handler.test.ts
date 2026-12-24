import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Alerter, AlertKind } from "../../src/alerts/alerter.ts";
import { LogLevel, type ProviderLimits } from "../../src/config/config.ts";
import { AttemptOutcomeKind, EventName, type RequestEvent } from "../../src/events/events.ts";
import { createLogger, type Logger } from "../../src/logger/logger.ts";
import {
  FirstCandidateChooser,
  type ModelChooser,
  ModelNotOfferedError,
  NoModelAvailableError,
} from "../../src/model/chooser.ts";
import {
  type FinishedModelCall,
  ModelAnswerEmptyError,
  ModelRequestHandler,
} from "../../src/model/handler.ts";
import { OpenAiProvider } from "../../src/model/providers/openai.ts";
import { ModelCallTally } from "../../src/model/tally.ts";
import { createRequester, RequestBudgetSpentError } from "../../src/requester/requester.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServers, replyAfter, replyWith, replyWithEvents } from "../support/local-server.ts";
import { logLinesIn } from "../support/log-lines.ts";
import { eventsEndingIn, eventsOfAnAnswer } from "../support/openai-stream.ts";
import { RememberingChannel } from "../support/remembering-channel.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import { FIRST_MODEL, SECOND_MODEL, TwoModelProvider } from "../support/two-models.ts";

const KEY = "test-key-that-must-not-be-logged";
const REQUEST = {
  kind: "greeting",
  instructions: "Answer in five words.",
  input: "Say hello to Jane.",
};
// The requester's own policy allows one attempt; the provider's allows three. A retry therefore
// proves the provider's limits were the ones used.
const REQUESTER_POLICY = {
  attemptTimeoutMs: 2_000,
  maxAttempts: 1,
  totalBudgetMs: 5_000,
  firstBackoffMs: 10,
};
const PROVIDER_LIMITS: ProviderLimits = {
  requestPolicy: {
    attemptTimeoutMs: 2_000,
    maxAttempts: 3,
    totalBudgetMs: 5_000,
    firstBackoffMs: 10,
  },
  slowAlertMs: 100,
};
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));

let scratch: string;
let logger: Logger;
let tally: ModelCallTally;
let alerts: RememberingChannel;
const servers = new LocalServers();

beforeEach(() => {
  scratch = createScratchFolder("handler");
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

function logText(): string {
  return readFileSync(logger.filePath, "utf8");
}

describe("a completion", () => {
  test("returns the text and names the provider and model that produced it", async () => {
    const { handler, provider } = await handlerAnswering(HELLO);
    const answer = await handler.complete(REQUEST);
    expect(answer).toMatchObject({
      text: "Hello Jane.",
      provider: "openai",
      model: provider.models[0],
    });
  });

  test("reaches the service with the chosen model's name", async () => {
    const { handler, provider, local } = await handlerAnswering(HELLO);
    await handler.complete(REQUEST);
    expect(JSON.parse(local.received[0]?.body ?? "{}").model).toBe(provider.models[0]);
  });

  test("is retried under the provider's limits, not the requester's own", async () => {
    const { handler, local } = await handlerAnswering(UNAVAILABLE, HELLO);
    const answer = await handler.complete(REQUEST);
    expect(answer.text).toBe("Hello Jane.");
    expect(answer.attempts).toHaveLength(2);
    expect(local.received).toHaveLength(2);
  });

  test("a limit the provider does not state falls back to the requester's own", async () => {
    const server = await servers.answering(UNAVAILABLE, HELLO);
    const limits = { requestPolicy: {}, slowAlertMs: 100 };
    const provider = new OpenAiProvider({
      apiKey: KEY,
      limits,
      baseUrl: server.url,
      promptCaching: true,
    });
    await failureOf(handlerOver([provider]).complete(REQUEST));
    expect(server.received).toHaveLength(REQUESTER_POLICY.maxAttempts);
  });

  test("fails when attempts run out, carrying each one, and the package made one call per attempt", async () => {
    const { handler, local } = await handlerAnswering(UNAVAILABLE);
    const failure = (await failureOf(handler.complete(REQUEST))) as RequestBudgetSpentError;
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.attempts.map((attempt) => attempt.status)).toEqual([503, 503, 503]);
    expect(local.received).toHaveLength(3);
  });

  test("fails when the response holds no text, and does not return an empty answer", async () => {
    const { handler } = await handlerAnswering(replyWithEvents(eventsOfAnAnswer("m", [])));
    expect(await failureOf(handler.complete(REQUEST))).toBeInstanceOf(ModelAnswerEmptyError);
  });

  test("fails before any request when there is no candidate", async () => {
    expect(await failureOf(handlerOver([]).complete(REQUEST))).toBeInstanceOf(
      NoModelAvailableError,
    );
  });
});

describe("prompt caching, switched on the provider the handler chose", () => {
  const CACHED_TOKENS = 1_152;
  const ANSWER_FROM_THE_CACHE = replyWithEvents(
    eventsOfAnAnswer("m", ["Hello", " Jane."], { cachedTokens: CACHED_TOKENS }),
  );
  const CACHING_ON = true;
  const CACHING_OFF = false;

  function providerAt(url: string, promptCaching: boolean): OpenAiProvider {
    return new OpenAiProvider({
      apiKey: KEY,
      limits: PROVIDER_LIMITS,
      baseUrl: url,
      promptCaching,
    });
  }

  const choosingTheSecond: ModelChooser = {
    choose: (candidates) => {
      const [, second] = candidates;
      if (!second) throw new NoModelAvailableError();
      return second;
    },
  };

  function handlerChoosingTheSecondOf(providers: OpenAiProvider[]): ModelRequestHandler {
    return new ModelRequestHandler({
      providers,
      chooser: choosingTheSecond,
      tally,
      alerter: new Alerter([alerts], logger),
      requester: createRequester({ logger, policy: REQUESTER_POLICY }),
    });
  }

  function tallyEntries(): Record<string, unknown>[] {
    const files = readdirSync(scratch).filter((name) => name.startsWith("model-calls-"));
    return files.flatMap((name) => logLinesIn(join(scratch, name)));
  }

  test("switched on, the input tokens served from the cache are kept in the attempt's tally entry", async () => {
    const server = await servers.answering(ANSWER_FROM_THE_CACHE);
    await handlerOver([providerAt(server.url, CACHING_ON)]).complete(REQUEST);
    expect(tallyEntries()).toEqual([expect.objectContaining({ cachedInputTokens: CACHED_TOKENS })]);
  });

  test("switched off, the tally entry holds no cached-token figure", async () => {
    const server = await servers.answering(ANSWER_FROM_THE_CACHE);
    await handlerOver([providerAt(server.url, CACHING_OFF)]).complete(REQUEST);
    const [entry] = tallyEntries();
    expect(entry).toBeDefined();
    expect(entry).not.toHaveProperty("cachedInputTokens");
  });

  test("each attempt's entry holds that attempt's figure, and a failed attempt none", async () => {
    const server = await servers.answering(UNAVAILABLE, ANSWER_FROM_THE_CACHE);
    await handlerOver([providerAt(server.url, CACHING_ON)]).complete(REQUEST);
    const [failed, answered] = tallyEntries();
    expect(failed).not.toHaveProperty("cachedInputTokens");
    expect(answered).toMatchObject({ cachedInputTokens: CACHED_TOKENS });
  });

  test("the switch is the chosen provider's: caching off on the chosen one keeps no figure", async () => {
    const server = await servers.answering(ANSWER_FROM_THE_CACHE);
    const providers = [providerAt(server.url, CACHING_ON), providerAt(server.url, CACHING_OFF)];
    await handlerChoosingTheSecondOf(providers).complete(REQUEST);
    expect(tallyEntries()[0]).not.toHaveProperty("cachedInputTokens");
    expect(JSON.parse(server.received[0]?.body ?? "{}")).not.toHaveProperty("prompt_cache_key");
  });

  test("the switch is the chosen provider's: caching on on the chosen one keeps the figure", async () => {
    const server = await servers.answering(ANSWER_FROM_THE_CACHE);
    const providers = [providerAt(server.url, CACHING_OFF), providerAt(server.url, CACHING_ON)];
    await handlerChoosingTheSecondOf(providers).complete(REQUEST);
    expect(tallyEntries()[0]).toMatchObject({ cachedInputTokens: CACHED_TOKENS });
  });
});

describe("what the handler keeps of a completion", () => {
  test("every attempt is in the tally with its outcome", async () => {
    const { handler, provider } = await handlerAnswering(UNAVAILABLE, HELLO);
    await handler.complete(REQUEST);
    const [model = ""] = provider.models;
    expect(tally.figuresFor("openai", model)).toMatchObject({ calls: 2, failures: 1 });
  });

  test("its figures can be read back from the handler, per candidate", async () => {
    const { handler, provider } = await handlerAnswering(HELLO);
    await handler.complete(REQUEST);
    expect(handler.figures()).toMatchObject([
      { provider: "openai", model: provider.models[0], calls: 1, failures: 0 },
    ]);
  });

  test("the log holds what was sent and what came back, and never the key", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, HELLO);
    await handler.complete(REQUEST);
    expect(logText()).toContain(REQUEST.instructions);
    expect(logText()).toContain(REQUEST.input);
    expect(logText()).toContain("overloaded");
    expect(logText()).toContain("Hello Jane.");
    expect(logText()).not.toContain(KEY);
  });
});

describe("an attempt that gets no answer at all", () => {
  async function completionAgainstAClosedServer() {
    const { handler, provider, local } = await handlerAnswering(HELLO);
    await local.close();
    await failureOf(handler.complete(REQUEST));
    return provider;
  }

  test("is in the tally as a failure", async () => {
    const provider = await completionAgainstAClosedServer();
    const [model = ""] = provider.models;
    const attempts = PROVIDER_LIMITS.requestPolicy.maxAttempts;
    expect(tally.figuresFor("openai", model)).toMatchObject({
      calls: attempts,
      failures: attempts,
    });
  });

  test("raises a Failed alert", async () => {
    await completionAgainstAClosedServer();
    expect(alerts.delivered.map((alert) => alert.kind)).toContain(AlertKind.Failed);
  });
});

describe("a listener that throws", () => {
  test("costs neither the alert nor the tally", async () => {
    const { handler, provider } = await handlerAnswering(UNAVAILABLE, HELLO);
    const [model = ""] = provider.models;
    await handler.complete(REQUEST, {
      onEvent: () => {
        throw new Error("the screen is gone");
      },
    });
    expect(alerts.delivered).toMatchObject([{ kind: AlertKind.Failed }]);
    expect(tally.figuresFor("openai", model).calls).toBe(2);
  });
});

describe("when the tally cannot be written", () => {
  async function completionWithABlockedTally() {
    const blocked = join(scratch, "a-file-not-a-folder");
    writeFileSync(blocked, "");
    tally = new ModelCallTally({ directory: blocked });
    const { handler } = await handlerAnswering(UNAVAILABLE, HELLO);
    const events: RequestEvent[] = [];
    vi.spyOn(console, "error").mockImplementation(() => {});
    const answer = await handler.complete(REQUEST, { onEvent: (event) => events.push(event) });
    vi.restoreAllMocks();
    return { answer, events };
  }

  test("the alert for a failed attempt is still delivered", async () => {
    await completionWithABlockedTally();
    expect(alerts.delivered).toMatchObject([{ kind: AlertKind.Failed }]);
  });

  test("the caller still gets every event, and the answer", async () => {
    const { answer, events } = await completionWithABlockedTally();
    expect(answer.text).toBe("Hello Jane.");
    expect(events.filter((event) => event.name === EventName.AttemptAnswered)).toHaveLength(2);
  });
});

describe("alerts from a completion", () => {
  test("a failed attempt raises a Failed alert naming the provider and model", async () => {
    const { handler, provider } = await handlerAnswering(UNAVAILABLE, HELLO);
    await handler.complete(REQUEST);
    expect(alerts.delivered).toMatchObject([
      { kind: AlertKind.Failed, source: "model", subject: `openai ${provider.models[0]}` },
    ]);
  });

  test("an attempt over the provider's slow limit raises a Slow alert", async () => {
    const { handler } = await handlerAnswering(replyAfter(250, HELLO));
    await handler.complete(REQUEST);
    expect(alerts.delivered).toMatchObject([{ kind: AlertKind.Slow }]);
  });

  test("a quick success raises nothing", async () => {
    const { handler } = await handlerAnswering(HELLO);
    await handler.complete(REQUEST);
    expect(alerts.delivered).toEqual([]);
  });
});

describe("the events of a completion", () => {
  test("reach the caller in order: the failed attempt, the retry, then the tokens", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE, HELLO);
    const events: RequestEvent[] = [];
    await handler.complete(REQUEST, { onEvent: (event) => events.push(event) });
    expect(events.map((event) => event.name)).toEqual([
      EventName.RequestStarted,
      EventName.AttemptStarted,
      EventName.AttemptAnswered,
      EventName.RetryScheduled,
      EventName.AttemptStarted,
      EventName.Token,
      EventName.Token,
      EventName.AttemptAnswered,
      EventName.RequestSucceeded,
    ]);
    expect(events[2]).toMatchObject({ outcome: AttemptOutcomeKind.AnsweredUnavailable });
  });
});

describe("an answer the service ends incomplete", () => {
  const CUT_SHORT = replyWithEvents(
    eventsEndingIn("response.incomplete", {
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
    }),
  );

  test("fails with a message that gives the service's reason", async () => {
    const { handler } = await handlerAnswering(CUT_SHORT);
    const failure = await failureOf(handler.complete(REQUEST));
    expect(String(failure)).toContain("max_output_tokens");
    expect(String(failure)).not.toContain("undefined");
  });

  test("raises an alert whose detail gives the reason", async () => {
    const { handler } = await handlerAnswering(CUT_SHORT);
    await failureOf(handler.complete(REQUEST));
    expect(alerts.delivered[0]?.detail).toContain("max_output_tokens");
  });
});

describe("a finished model call", () => {
  function remembering() {
    const finished: FinishedModelCall[] = [];
    const onCallFinished = async (call: FinishedModelCall) => {
      finished.push(call);
    };
    return { finished, onCallFinished };
  }

  test("is handed to the caller once, with the provider, model, request and every attempt", async () => {
    const { handler, provider } = await handlerAnswering(UNAVAILABLE, HELLO);
    const { finished, onCallFinished } = remembering();
    await handler.complete(REQUEST, { onCallFinished });
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({
      provider: "openai",
      model: provider.models[0],
      request: REQUEST,
    });
    expect(finished[0]?.attempts.map((attempt) => attempt.status)).toEqual([503, 200]);
  });

  test("is handed over with exactly what was sent: the body that reached the service", async () => {
    const { handler, local } = await handlerAnswering(HELLO);
    const { finished, onCallFinished } = remembering();
    await handler.complete(REQUEST, { onCallFinished });
    expect(finished[0]?.sent.body).toEqual(JSON.parse(local.received[0]?.body ?? "{}"));
    expect(finished[0]?.sent.headers).toMatchObject({
      "Idempotency-Key": local.received[0]?.headers["idempotency-key"],
    });
  });

  test("is handed over with every attempt when the request fails", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE);
    const { finished, onCallFinished } = remembering();
    const failure = await failureOf(handler.complete(REQUEST, { onCallFinished }));
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(finished[0]?.attempts.map((attempt) => attempt.status)).toEqual([503, 503, 503]);
  });

  test("is not handed over when the request ended before its first attempt, and the failure is its own", async () => {
    const { provider } = await handlerAnswering(HELLO);
    const endedBeforeAnyAttempt = new Error("the request ended before its first attempt");
    const handler = new ModelRequestHandler({
      providers: [provider],
      chooser: new FirstCandidateChooser(),
      tally,
      alerter: new Alerter([alerts], logger),
      requester: {
        run: () => Promise.reject(endedBeforeAnyAttempt),
        send: () => Promise.reject(endedBeforeAnyAttempt),
      },
    });
    const { finished, onCallFinished } = remembering();
    expect(await failureOf(handler.complete(REQUEST, { onCallFinished }))).toBe(
      endedBeforeAnyAttempt,
    );
    expect(finished).toHaveLength(0);
  });

  test("is handed over with its attempt when the answer holds no text", async () => {
    const { handler } = await handlerAnswering(replyWithEvents(eventsOfAnAnswer("m", [])));
    const { finished, onCallFinished } = remembering();
    await failureOf(handler.complete(REQUEST, { onCallFinished }));
    expect(finished[0]?.attempts).toHaveLength(1);
  });

  test("that cannot be kept fails the completion with the reason", async () => {
    const { handler } = await handlerAnswering(HELLO);
    const cannotKeep = new Error("the database is unreachable");
    const onCallFinished = async () => {
      throw cannotKeep;
    };
    expect(await failureOf(handler.complete(REQUEST, { onCallFinished }))).toBe(cannotKeep);
  });

  test("that failed and cannot be kept raises the request's failure first, with the reason it was not kept", async () => {
    const { handler } = await handlerAnswering(UNAVAILABLE);
    const cannotKeep = new Error("the database is unreachable");
    const onCallFinished = async () => {
      throw cannotKeep;
    };
    const failure = (await failureOf(
      handler.complete(REQUEST, { onCallFinished }),
    )) as AggregateError;
    expect(failure).toBeInstanceOf(AggregateError);
    expect(failure.errors[0]).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.errors[1]).toBe(cannotKeep);
  });
});

describe("the model a run first used", () => {
  async function handlerOfTwoModels() {
    const local = await servers.answering(HELLO);
    const provider = new TwoModelProvider({
      apiKey: KEY,
      limits: PROVIDER_LIMITS,
      baseUrl: local.url,
      promptCaching: true,
    });
    return { local, handler: handlerOver([provider]) };
  }

  test("is named by the handler without a request: the provider and the model it would choose", async () => {
    const { handler } = await handlerOfTwoModels();
    expect(handler.chosenModel()).toEqual({ provider: "openai", model: FIRST_MODEL });
  });

  test("kept to, every completion goes to it, whatever the chooser would choose", async () => {
    const { handler, local } = await handlerOfTwoModels();
    const kept = handler.keptTo({ provider: "openai", model: SECOND_MODEL });
    const answer = await kept.complete(REQUEST);
    expect(answer.model).toBe(SECOND_MODEL);
    expect(JSON.parse(local.received[0]?.body ?? "{}").model).toBe(SECOND_MODEL);
  });

  test("kept to, the call is rebuilt for it", async () => {
    const { handler } = await handlerOfTwoModels();
    const kept = handler.keptTo({ provider: "openai", model: SECOND_MODEL });
    expect(kept.callFor(REQUEST)).toMatchObject({ provider: "openai", model: SECOND_MODEL });
  });

  test("kept to, the handler it came from still chooses as before", async () => {
    const { handler } = await handlerOfTwoModels();
    handler.keptTo({ provider: "openai", model: SECOND_MODEL });
    expect(handler.chosenModel().model).toBe(FIRST_MODEL);
  });

  test("that no provider offers any more is refused, naming it, before anything is sent", async () => {
    const { handler, local } = await handlerOfTwoModels();
    const kept = handler.keptTo({ provider: "openai", model: "a-model-since-withdrawn" });
    const failure = await failureOf(kept.complete(REQUEST));
    expect(failure).toBeInstanceOf(ModelNotOfferedError);
    expect(String(failure)).toContain("a-model-since-withdrawn");
    expect(local.received).toHaveLength(0);
  });
});
