import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Alerter, AlertKind } from "../../src/alerts/alerter.ts";
import { LogLevel, type RequestPolicy } from "../../src/config/config.ts";
import { EventName, type RequestEvent } from "../../src/events/events.ts";
import {
  type FinishedHelperCall,
  GoToMarketHelper,
  HelperAnswerUnreadableError,
  HelperUnavailableError,
} from "../../src/helper/helper-client.ts";
import {
  type HelperStub,
  StubScenario,
  startHelperStub,
} from "../../src/helper-stub/helper-stub.ts";
import { createLogger, type Logger } from "../../src/logger/logger.ts";
import { createRequester } from "../../src/requester/requester.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServers, replyAfter, replyWith } from "../support/local-server.ts";
import { RememberingChannel } from "../support/remembering-channel.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const QUICK_POLICY: RequestPolicy = {
  attemptTimeoutMs: 500,
  maxAttempts: 3,
  totalBudgetMs: 3_000,
  firstBackoffMs: 5,
};
const SLOW_ALERT_MS = 300;
const COMPANY = "Big Bet Sports";
const UNAVAILABLE = replyWith(503, { error: "unavailable" });
const BRIEF_HINTS = {
  vertical: "igaming",
  companyType: "operator",
  operatingRegions: ["US"],
  supportMotion: "high_volume",
  isCryptoRelated: false,
  kycAmlIntensity: "high",
  confidence: 0.85,
};

let scratch: string;
let logger: Logger;
let alerts: RememberingChannel;
let stub: HelperStub | undefined;
const servers = new LocalServers();

beforeEach(() => {
  scratch = createScratchFolder("helper-client");
  logger = createLogger({ directory: scratch, leastLevel: LogLevel.Trace, secretValues: [] });
  alerts = new RememberingChannel();
});

afterEach(async () => {
  await servers.closeAll();
  await stub?.close();
  stub = undefined;
  removeScratchFolder(scratch);
});

function helperAt(url: string): GoToMarketHelper {
  return new GoToMarketHelper({
    requester: createRequester({ logger, policy: QUICK_POLICY }),
    alerter: new Alerter([alerts], logger),
    url,
    slowAlertMs: SLOW_ALERT_MS,
  });
}

async function stubPlaying(scenario: StubScenario): Promise<string> {
  stub = await startHelperStub(scenario);
  return stub.url;
}

describe("asking the helper about a company", () => {
  test("sends one POST to its address, whose body is the company's name alone", async () => {
    const server = await servers.answering(replyWith(200, BRIEF_HINTS));
    await helperAt(server.url).hintsFor(COMPANY);
    expect(server.received).toHaveLength(1);
    expect(server.received[0]?.method).toBe("POST");
    expect(JSON.parse(server.received[0]?.body ?? "")).toEqual({ name: COMPANY });
  });

  test("answers with the hints the helper gave", async () => {
    const url = await stubPlaying(StubScenario.HighConfidence);
    expect(await helperAt(url).hintsFor(COMPANY)).toEqual(BRIEF_HINTS);
  });

  test("a 503 and then an answer gives the answer", async () => {
    const server = await servers.answering(UNAVAILABLE, replyWith(200, BRIEF_HINTS));
    expect(await helperAt(server.url).hintsFor(COMPANY)).toEqual(BRIEF_HINTS);
    expect(server.received).toHaveLength(2);
  });

  test("keeps only the fields of the brief's shape that have the brief's type", async () => {
    const answer = { ...BRIEF_HINTS, confidence: "high", operatingRegions: "US", extra: 1 };
    const server = await servers.answering(replyWith(200, answer));
    const { confidence: _c, operatingRegions: _r, ...kept } = BRIEF_HINTS;
    expect(await helperAt(server.url).hintsFor(COMPANY)).toEqual(kept);
  });
});

describe("a helper that cannot answer", () => {
  test("after the requester's retries raises a failure that carries every attempt", async () => {
    const url = await stubPlaying(StubScenario.AlwaysUnavailable);
    const failure = await failureOf(helperAt(url).hintsFor(COMPANY));
    expect(failure).toBeInstanceOf(HelperUnavailableError);
    expect((failure as HelperUnavailableError).attempts).toHaveLength(QUICK_POLICY.maxAttempts);
  });

  test("whose answer is not an object of hints raises a failure of its own kind, saying why, after one attempt", async () => {
    const server = await servers.answering(replyWith(200, ["not", "hints"]));
    const failure = await failureOf(helperAt(server.url).hintsFor(COMPANY));
    expect(failure).toBeInstanceOf(HelperAnswerUnreadableError);
    expect(failure).toBeInstanceOf(HelperUnavailableError);
    expect(String((failure as Error).message)).toMatch(/not an object/);
    expect(server.received).toHaveLength(1);
  });

  test("that answers 503 on every attempt is not a failure to read its answer", async () => {
    const server = await servers.answering(UNAVAILABLE);
    const failure = await failureOf(helperAt(server.url).hintsFor(COMPANY));
    expect(failure).not.toBeInstanceOf(HelperAnswerUnreadableError);
  });
});

describe("what is told of the call", () => {
  test("every event of the request reaches the listener", async () => {
    const server = await servers.answering(UNAVAILABLE, replyWith(200, BRIEF_HINTS));
    const events: RequestEvent[] = [];
    await helperAt(server.url).hintsFor(COMPANY, { onEvent: (event) => events.push(event) });
    expect(events.map((event) => event.name)).toContain(EventName.RetryScheduled);
    expect(events.at(-1)?.name).toBe(EventName.RequestSucceeded);
  });

  test("the finished call is handed on whole, with what was sent", async () => {
    const server = await servers.answering(UNAVAILABLE, replyWith(200, BRIEF_HINTS));
    const calls: FinishedHelperCall[] = [];
    await helperAt(server.url).hintsFor(COMPANY, {
      onCallFinished: async (call) => void calls.push(call),
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.sent).toMatchObject({
      method: "POST",
      url: server.url,
      body: { name: COMPANY },
    });
    expect(calls[0]?.attempts.map((attempt) => attempt.status)).toEqual([503, 200]);
    expect(calls[0]?.attempts[1]?.body).toEqual(BRIEF_HINTS);
  });

  test("a call that fails is handed on too, before the failure is raised", async () => {
    const url = await stubPlaying(StubScenario.AlwaysUnavailable);
    const calls: FinishedHelperCall[] = [];
    const asking = helperAt(url).hintsFor(COMPANY, {
      onCallFinished: async (call) => void calls.push(call),
    });
    await failureOf(asking);
    expect(calls[0]?.attempts).toHaveLength(QUICK_POLICY.maxAttempts);
  });

  test("a failed attempt raises a failed alert from the helper", async () => {
    const server = await servers.answering(UNAVAILABLE, replyWith(200, BRIEF_HINTS));
    await helperAt(server.url).hintsFor(COMPANY);
    expect(alerts.delivered.map((alert) => [alert.source, alert.kind])).toEqual([
      ["helper", AlertKind.Failed],
    ]);
  });

  test("an attempt slower than its limit raises a slow alert", async () => {
    const slowly = replyAfter(SLOW_ALERT_MS + 50, replyWith(200, BRIEF_HINTS));
    const server = await servers.answering(slowly);
    await helperAt(server.url).hintsFor(COMPANY);
    expect(alerts.delivered.map((alert) => alert.kind)).toEqual([AlertKind.Slow]);
  });
});
