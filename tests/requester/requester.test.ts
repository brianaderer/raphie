import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { LogLevel, type RequestPolicy } from "../../src/config/config.ts";
import { EventName, type RequestEvent } from "../../src/events/events.ts";
import { createLogger, type Logger } from "../../src/logger/logger.ts";
import {
  type AttemptOutcome,
  AttemptOutcomeKind,
  createRequester,
  type Operation,
  RequestBudgetSpentError,
  RequestRejectedError,
  RequestStreamBrokenError,
} from "../../src/requester/requester.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServers, replyAfter, replyWith } from "../support/local-server.ts";
import { logLinesIn } from "../support/log-lines.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

// Milliseconds, not seconds, so the tests are fast. The shape is the real policy's.
const QUICK_POLICY: RequestPolicy = {
  attemptTimeoutMs: 150,
  maxAttempts: 3,
  totalBudgetMs: 2_000,
  firstBackoffMs: 20,
};
const UNAVAILABLE = replyWith(503, { error: "unavailable" });
const HINTS = { vertical: "igaming" };
const OK = replyWith(200, HINTS);

let scratch: string;
let logger: Logger;
const servers = new LocalServers();

beforeEach(() => {
  scratch = createScratchFolder("requester");
  logger = createLogger({ directory: scratch, leastLevel: LogLevel.Trace, secretValues: [] });
});

afterEach(async () => {
  await servers.closeAll();
  removeScratchFolder(scratch);
});

const REQUEST_BODY = { name: "Big Bet Sports" };

function send(url: string, policy: Partial<RequestPolicy> = {}) {
  const requester = createRequester({ logger, policy: { ...QUICK_POLICY, ...policy } });
  return requester.send({ method: "POST", url, body: REQUEST_BODY });
}

/** An operation that plays out the given attempts in turn, handing on each one's tokens first. */
function operationPlaying(
  ...attempts: { tokens?: string[]; outcome: AttemptOutcome }[]
): Operation {
  let played = 0;
  return {
    describe: () => ({ operation: "scripted" }),
    async attempt({ handOnToken }) {
      const current = attempts[Math.min(played, attempts.length - 1)];
      played += 1;
      if (!current) throw new Error("operationPlaying was given no attempt");
      for (const token of current.tokens ?? []) handOnToken(token);
      return current.outcome;
    },
  };
}

const ANSWERED: AttemptOutcome = { kind: AttemptOutcomeKind.Answered, body: "done" };
const UNAVAILABLE_OUTCOME: AttemptOutcome = {
  kind: AttemptOutcomeKind.AnsweredUnavailable,
  status: 503,
};

function loggedEvents(): Record<string, unknown>[] {
  return logLinesIn(logger.filePath);
}

describe("a request that is answered", () => {
  test("returns the response after exactly one attempt when the first answer is a 200", async () => {
    const local = await servers.answering(OK);
    const response = await send(local.url);
    expect(response).toMatchObject({ status: 200, body: HINTS });
    expect(local.received).toHaveLength(1);
  });

  test("tells the caller how many attempts the answer took", async () => {
    const local = await servers.answering(UNAVAILABLE, OK);
    const response = await send(local.url);
    expect(response.attempts.map((attempt) => attempt.status)).toEqual([503, 200]);
  });

  test("sends the body as JSON", async () => {
    const local = await servers.answering(OK);
    await send(local.url);
    expect(local.received[0]).toMatchObject({ method: "POST", body: '{"name":"Big Bet Sports"}' });
    expect(local.received[0]?.headers["content-type"]).toBe("application/json");
  });

  test("returns the response after two attempts when a 503 is followed by a 200", async () => {
    const local = await servers.answering(UNAVAILABLE, OK);
    expect(await send(local.url)).toMatchObject({ status: 200 });
    expect(local.received).toHaveLength(2);
  });

  test("retries an answer that comes later than the attempt's limit", async () => {
    const local = await servers.answering(replyAfter(400, OK), OK);
    expect(await send(local.url)).toMatchObject({ status: 200 });
    expect(local.received).toHaveLength(2);
  });

  test.each([408, 429, 500, 502, 503])("retries a %i", async (status) => {
    const local = await servers.answering(replyWith(status, { error: "not now" }), OK);
    expect(await send(local.url)).toMatchObject({ status: 200 });
    expect(local.received).toHaveLength(2);
  });

  test.each([400, 404, 499])("does not retry a %i", async (status) => {
    const local = await servers.answering(replyWith(status, { error: "wrong" }), OK);
    expect(await failureOf(send(local.url))).toBeInstanceOf(RequestRejectedError);
    expect(local.received).toHaveLength(1);
  });

  test("retries a 2xx whose body is not JSON", async () => {
    const local = await servers.answering(replyWith(200, "<html>not json</html>"), OK);
    expect(await send(local.url)).toMatchObject({ body: HINTS });
    expect(local.received).toHaveLength(2);
  });
});

describe("a request that fails", () => {
  test("fails at once, after one attempt, on a 400", async () => {
    const local = await servers.answering(replyWith(400, { error: "bad body" }));
    const failure = await failureOf(send(local.url));
    expect(failure).toBeInstanceOf(RequestRejectedError);
    expect(local.received).toHaveLength(1);
  });

  test("fails when the attempts run out, carrying each attempt's outcome", async () => {
    const local = await servers.answering(UNAVAILABLE);
    const failure = (await failureOf(send(local.url))) as RequestBudgetSpentError;
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.attempts.map((attempt) => attempt.status)).toEqual([503, 503, 503]);
  });

  test("never makes a fourth attempt", async () => {
    const local = await servers.answering(UNAVAILABLE);
    await failureOf(send(local.url));
    expect(local.received).toHaveLength(3);
  });

  test("fails when the total time runs out, even with attempts left", async () => {
    const local = await servers.answering(replyAfter(120, UNAVAILABLE));
    const failure = await failureOf(send(local.url, { totalBudgetMs: 200, maxAttempts: 10 }));
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(local.received.length).toBeLessThan(4);
  });

  test("cuts an attempt short at the total limit, not at its own", async () => {
    const local = await servers.answering(replyAfter(1_000, OK));
    const started = Date.now();
    const failure = (await failureOf(
      send(local.url, { attemptTimeoutMs: 5_000, totalBudgetMs: 150 }),
    )) as RequestBudgetSpentError;
    expect(Date.now() - started).toBeLessThan(600);
    expect(failure.attempts.at(-1)?.kind).toBe(AttemptOutcomeKind.CutShortByTotalLimit);
  });

  test("does not start a wait that would pass the total limit", async () => {
    const local = await servers.answering(UNAVAILABLE);
    const started = Date.now();
    await failureOf(send(local.url, { firstBackoffMs: 5_000, totalBudgetMs: 300 }));
    expect(Date.now() - started).toBeLessThan(250);
    expect(local.received).toHaveLength(1);
  });

  test("retries a refused connection, then fails as budget spent", async () => {
    const local = await servers.answering(OK);
    const url = local.url;
    await local.close();
    const failure = (await failureOf(send(url))) as RequestBudgetSpentError;
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.attempts.map((attempt) => attempt.kind)).toEqual(
      Array(3).fill(AttemptOutcomeKind.ConnectionFailed),
    );
  });
});

describe("the waits between attempts", () => {
  test("the second wait is always longer than the first", async () => {
    const local = await servers.answering(UNAVAILABLE);
    await failureOf(send(local.url, { firstBackoffMs: 40 }));
    const waits = loggedEvents()
      .filter((line) => line.event === EventName.RetryScheduled)
      .map((line) => Number(line.waitMs));
    expect(waits).toHaveLength(2);
    expect(waits[0]).toBeGreaterThanOrEqual(30);
    expect(waits[0]).toBeLessThanOrEqual(50);
    expect(waits[1]).toBeGreaterThanOrEqual(60);
    expect(waits[1]).toBeLessThanOrEqual(100);
  });

  test("a Retry-After header sets the wait", async () => {
    const local = await servers.answering(replyWith(503, {}, { "Retry-After": "1" }), OK);
    const started = Date.now();
    await send(local.url);
    expect(Date.now() - started).toBeGreaterThanOrEqual(1_000);
  });

  test("a Retry-After written as a date is passed over for the usual wait", async () => {
    const asADate = { "Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT" };
    const local = await servers.answering(replyWith(503, {}, asADate), OK);
    await send(local.url, { firstBackoffMs: 40 });
    const scheduled = loggedEvents().find((line) => line.event === EventName.RetryScheduled);
    expect(scheduled?.waitMs).toBeGreaterThanOrEqual(30);
    expect(scheduled?.waitMs).toBeLessThanOrEqual(50);
  });

  test("a Retry-After that does not fit the total fails the request at once", async () => {
    const local = await servers.answering(replyWith(503, {}, { "Retry-After": "30" }), OK);
    const failure = await failureOf(send(local.url));
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(local.received).toHaveLength(1);
  });
});

describe("what marks the attempts of one request", () => {
  test("every attempt carries the same request id, and two requests differ", async () => {
    const local = await servers.answering(UNAVAILABLE, OK, OK);
    await send(local.url);
    await send(local.url);
    const ids = local.received.map((request) => request.headers["x-request-id"]);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  test("every attempt carries the same idempotency key, and two requests differ", async () => {
    const local = await servers.answering(UNAVAILABLE, OK, OK);
    await send(local.url);
    await send(local.url);
    const keys = local.received.map((request) => request.headers["idempotency-key"]);
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  test("each attempt's record carries the request id and the idempotency key it was sent with", async () => {
    const local = await servers.answering(UNAVAILABLE, OK);
    const response = await send(local.url);
    const sent = local.received.map((request) => ({
      requestId: request.headers["x-request-id"],
      idempotencyKey: request.headers["idempotency-key"],
    }));
    const recorded = response.attempts.map(({ requestId, idempotencyKey }) => ({
      requestId,
      idempotencyKey,
    }));
    expect(recorded).toEqual(sent);
  });

  test("each attempt's record carries when it was sent and answered, to the millisecond", async () => {
    const local = await servers.answering(UNAVAILABLE, replyAfter(30, OK));
    const before = Date.now();
    const response = await send(local.url);
    const after = Date.now();
    for (const attempt of response.attempts) {
      expect(attempt.sentAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(attempt.answeredAt.getTime()).toBeLessThanOrEqual(after);
      expect(attempt.answeredAt.getTime() - attempt.sentAt.getTime()).toBe(attempt.durationMs);
    }
    const [first, second] = response.attempts;
    expect(second?.sentAt.getTime()).toBeGreaterThanOrEqual(first?.answeredAt.getTime() ?? 0);
  });
});

describe("the record of a request", () => {
  test("holds every attempt and the final result, in order", async () => {
    const local = await servers.answering(UNAVAILABLE, OK);
    await send(local.url);
    expect(loggedEvents().map((line) => line.event)).toEqual([
      EventName.RequestStarted,
      EventName.AttemptStarted,
      EventName.AttemptAnswered,
      EventName.RetryScheduled,
      EventName.AttemptStarted,
      EventName.AttemptAnswered,
      EventName.RequestSucceeded,
    ]);
  });

  test("holds the policy the request ran under", async () => {
    const local = await servers.answering(OK);
    await send(local.url);
    expect(loggedEvents()[0]?.policy).toEqual(QUICK_POLICY);
  });

  test("holds a failed answer's status and its whole body", async () => {
    const local = await servers.answering(UNAVAILABLE, OK);
    await send(local.url);
    const answered = loggedEvents().find((line) => line.event === EventName.AttemptAnswered);
    expect(answered).toMatchObject({ level: "warn", status: 503, body: { error: "unavailable" } });
  });

  test("ends with the failure when the request fails", async () => {
    const local = await servers.answering(UNAVAILABLE);
    await failureOf(send(local.url));
    expect(loggedEvents().at(-1)).toMatchObject({
      level: "error",
      event: EventName.RequestFailed,
      attempts: 3,
    });
  });
});

describe("limits given with a request", () => {
  test("replace the environment's for that request", async () => {
    const local = await servers.answering(UNAVAILABLE);
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    const request = { method: "POST", url: local.url, body: REQUEST_BODY };
    await failureOf(requester.send(request, { limits: { maxAttempts: 1 } }));
    expect(local.received).toHaveLength(1);
  });

  test("do not carry to the next request", async () => {
    const local = await servers.answering(UNAVAILABLE);
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    const request = { method: "POST", url: local.url, body: REQUEST_BODY };
    await failureOf(requester.send(request, { limits: { maxAttempts: 1 } }));
    await failureOf(requester.send(request));
    expect(local.received).toHaveLength(1 + QUICK_POLICY.maxAttempts);
  });

  test("leave the limits not given as the environment set them", async () => {
    const local = await servers.answering(OK);
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    await requester.send({ method: "POST", url: local.url }, { limits: { firstBackoffMs: 7 } });
    expect(loggedEvents()[0]?.policy).toEqual({ ...QUICK_POLICY, firstBackoffMs: 7 });
  });
});

describe("an operation handed to the requester", () => {
  test("is retried under the limits like an HTTP exchange", async () => {
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    const result = await requester.run(
      operationPlaying({ outcome: UNAVAILABLE_OUTCOME }, { outcome: ANSWERED }),
    );
    expect(result.answer.body).toBe("done");
    expect(result.attempts.map((attempt) => attempt.kind)).toEqual([
      AttemptOutcomeKind.AnsweredUnavailable,
      AttemptOutcomeKind.Answered,
    ]);
  });

  test("has what it sends, and every attempt, in the log", async () => {
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    await requester.run(operationPlaying({ outcome: ANSWERED }));
    expect(loggedEvents()[0]).toMatchObject({
      event: EventName.RequestStarted,
      operation: "scripted",
    });
    expect(loggedEvents().map((line) => line.event)).toContain(EventName.AttemptAnswered);
  });

  test("is not retried once part of its answer has been handed on", async () => {
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    const broken = {
      tokens: ["Dear "],
      outcome: { kind: AttemptOutcomeKind.ConnectionFailed, error: "reset" },
    };
    const failure = (await failureOf(
      requester.run(operationPlaying(broken)),
    )) as RequestStreamBrokenError;
    expect(failure).toBeInstanceOf(RequestStreamBrokenError);
    expect(failure.attempts).toHaveLength(1);
    expect(failure.attempts[0]?.kind).toBe(AttemptOutcomeKind.StreamBroken);
  });
});

describe("the pieces of an answer, in the log", () => {
  test("each piece's line carries its length, not its text", async () => {
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    await requester.run(operationPlaying({ tokens: ["Dear ", "Jane"], outcome: ANSWERED }));
    const pieces = loggedEvents().filter((line) => line.event === EventName.Token);
    expect(pieces.map((line) => line.length)).toEqual([5, 4]);
    expect(pieces.some((line) => "text" in line)).toBe(false);
  });

  test("the text handed on before an answer broke off is in that attempt's line", async () => {
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    const broken = {
      tokens: ["Dear ", "Ja"],
      outcome: { kind: AttemptOutcomeKind.ConnectionFailed, error: "reset" },
    };
    await failureOf(requester.run(operationPlaying(broken)));
    const failed = loggedEvents().find((line) => line.event === EventName.AttemptFailed);
    expect(failed).toMatchObject({
      kind: AttemptOutcomeKind.StreamBroken,
      textHandedOn: "Dear Ja",
    });
  });

  test("an attempt that handed nothing on carries no such text", async () => {
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    const refused = { kind: AttemptOutcomeKind.ConnectionFailed, error: "refused" };
    await requester.run(operationPlaying({ outcome: refused }, { outcome: ANSWERED }));
    const failed = loggedEvents().find((line) => line.event === EventName.AttemptFailed);
    expect(failed).toBeDefined();
    expect(failed).not.toHaveProperty("textHandedOn");
  });
});

describe("the events of a request", () => {
  async function eventsOf(
    ...attempts: Parameters<typeof operationPlaying>
  ): Promise<RequestEvent[]> {
    const events: RequestEvent[] = [];
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    await requester
      .run(operationPlaying(...attempts), { onEvent: (event) => events.push(event) })
      .catch(() => {});
    return events;
  }

  test("arrive in order: started, the attempt, its tokens, its answer, succeeded", async () => {
    const events = await eventsOf({ tokens: ["Dear ", "Jane"], outcome: ANSWERED });
    expect(events.map((event) => event.name)).toEqual([
      EventName.RequestStarted,
      EventName.AttemptStarted,
      EventName.Token,
      EventName.Token,
      EventName.AttemptAnswered,
      EventName.RequestSucceeded,
    ]);
  });

  test("carry the tokens' text", async () => {
    const events = await eventsOf({ tokens: ["Dear ", "Jane"], outcome: ANSWERED });
    const text = events.flatMap((event) => (event.name === EventName.Token ? [event.text] : []));
    expect(text.join("")).toBe("Dear Jane");
  });

  test("show a failed attempt and the scheduled retry before the next attempt", async () => {
    const events = await eventsOf({ outcome: UNAVAILABLE_OUTCOME }, { outcome: ANSWERED });
    expect(events.map((event) => event.name)).toEqual([
      EventName.RequestStarted,
      EventName.AttemptStarted,
      EventName.AttemptAnswered,
      EventName.RetryScheduled,
      EventName.AttemptStarted,
      EventName.AttemptAnswered,
      EventName.RequestSucceeded,
    ]);
    expect(events[2]).toMatchObject({
      outcome: AttemptOutcomeKind.AnsweredUnavailable,
      status: 503,
      attempt: 1,
    });
  });

  test("end with request failed, and why, when the request fails", async () => {
    const events = await eventsOf({ outcome: UNAVAILABLE_OUTCOME });
    expect(events.at(-1)).toMatchObject({
      name: EventName.RequestFailed,
      attempts: 3,
      reason: "RequestBudgetSpentError",
    });
  });

  test("share one request id", async () => {
    const events = await eventsOf({ outcome: UNAVAILABLE_OUTCOME }, { outcome: ANSWERED });
    expect(new Set(events.map((event) => event.requestId)).size).toBe(1);
  });

  test("a listener that throws does not fail the request", async () => {
    const requester = createRequester({ logger, policy: QUICK_POLICY });
    const run = requester.run(operationPlaying({ outcome: ANSWERED }), {
      onEvent: () => {
        throw new Error("the screen is gone");
      },
    });
    await expect(run).resolves.toMatchObject({ answer: { body: "done" } });
    const failed = loggedEvents().find((line) => line.event === EventName.ListenerFailed);
    expect(String(failed?.error)).toContain("the screen is gone");
  });
});
