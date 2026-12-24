import { randomUUID } from "node:crypto";
import { DelegateBackoff, handleWhen, retry, TimeoutStrategy, timeout, wrap } from "cockatiel";
import type { RequestPolicy } from "../config/config.ts";
import {
  type AttemptSummary,
  EventName,
  type RequestEvent,
  type RequestEventListener,
} from "../events/events.ts";
import type { Logger } from "../logger/logger.ts";
import {
  type AttemptOutcome,
  AttemptOutcomeKind,
  httpExchange,
  type Operation,
  type OutgoingRequest,
  type ReceivedResponse,
  type RequestMarks,
} from "./attempt.ts";

export {
  type AttemptContext,
  type AttemptOutcome,
  AttemptOutcomeKind,
  describeError,
  kindOfFailedStatus,
  type Operation,
  type OutgoingRequest,
  type ReceivedResponse,
  type RequestMarks,
} from "./attempt.ts";

/** One attempt as it is kept in a failure and in the log, with the marks it was sent under. */
export interface AttemptRecord extends AttemptOutcome, RequestMarks {
  attempt: number;
  /** When the attempt began, to the millisecond. */
  sentAt: Date;
  /** When it ended: answered, or given up on. */
  answeredAt: Date;
  durationMs: number;
}

export interface RunOptions {
  /** Each limit given replaces the environment's, for this request only. */
  limits?: Partial<RequestPolicy>;
  /** Told of everything that happens to the request, as it happens. */
  onEvent?: RequestEventListener;
}

/** What an operation's successful attempt produced, with the attempts it took. */
export interface RunResult {
  requestId: string;
  answer: AttemptOutcome;
  attempts: AttemptRecord[];
}

/** An HTTP answer, with the attempts it took to get it. */
export interface RequestResult extends ReceivedResponse {
  attempts: AttemptRecord[];
}

export interface Requester {
  /** Sends an HTTP request. */
  send(request: OutgoingRequest, options?: RunOptions): Promise<RequestResult>;
  /** Runs any operation under the same limits, retries, record and events. */
  run(operation: Operation, options?: RunOptions): Promise<RunResult>;
}

export interface RequesterParts {
  logger: Logger;
  policy: RequestPolicy;
}

abstract class RequestFailure extends Error {
  constructor(
    message: string,
    readonly attempts: AttemptRecord[],
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The service refused the request or ended its answer incomplete. It was not repeated. */
export class RequestRejectedError extends RequestFailure {
  constructor(attempts: AttemptRecord[]) {
    super(`The request was rejected${reasonOfTheLast(attempts)}`, attempts);
  }
}

// A refusal over HTTP has a status; one that arrives inside a stream has only its own words.
function reasonOfTheLast(attempts: AttemptRecord[]): string {
  const last = attempts.at(-1);
  if (last?.status !== undefined) return ` with status ${last.status}.`;
  return `: ${last?.error ?? "no reason was given."}`;
}

/** The request used up its attempts or its total time without a usable answer. */
export class RequestBudgetSpentError extends RequestFailure {
  constructor(attempts: AttemptRecord[]) {
    super(
      `No usable answer after ${attempts.length} attempt(s): ${attempts.at(-1)?.kind}.`,
      attempts,
    );
  }
}

/** The answer stopped after part of it had been handed on. It was not repeated. */
export class RequestStreamBrokenError extends RequestFailure {
  constructor(attempts: AttemptRecord[]) {
    super(
      `The answer broke off part-way: ${attempts.at(-1)?.error ?? "no reason given"}.`,
      attempts,
    );
  }
}

export function createRequester(parts: RequesterParts): Requester {
  const run: Requester["run"] = (operation, options = {}) => {
    const policy = { ...parts.policy, ...options.limits };
    return new RequestRun(operation, {
      logger: parts.logger,
      policy,
      onEvent: options.onEvent,
    }).run();
  };
  return {
    run,
    async send(request, options) {
      const { answer, attempts } = await run(httpExchange(request), options);
      return {
        status: answer.status ?? 0,
        headers: answer.headers ?? {},
        body: answer.body,
        attempts,
      };
    },
  };
}

const KINDS_WORTH_RETRYING = new Set([
  AttemptOutcomeKind.AnsweredUnavailable,
  AttemptOutcomeKind.AnsweredUnreadable,
  AttemptOutcomeKind.TimedOut,
  AttemptOutcomeKind.ConnectionFailed,
]);
const FAILURE_OF_KIND = new Map([
  [AttemptOutcomeKind.AnsweredRejected, RequestRejectedError],
  [AttemptOutcomeKind.StreamBroken, RequestStreamBrokenError],
]);
// The wait is spread a quarter either side of its nominal length. Since each wait doubles,
// the longest first wait (1.25x) is still shorter than the shortest second (1.5x).
const SHORTEST_WAIT_FACTOR = 0.75;
const WAIT_SPREAD = 0.5;
const MS_PER_SECOND = 1000;
const WHOLE_SECONDS = /^\d+$/;

/** An attempt that did not succeed, with the wait a retry of it would need. */
class AttemptFailure extends Error {
  constructor(
    readonly record: AttemptRecord,
    readonly waitBeforeRetryMs: number,
  ) {
    super(record.kind);
  }
}

interface RunParts extends RequesterParts {
  onEvent: RequestEventListener | undefined;
}

type LogLevelName = "trace" | "debug" | "info" | "warn" | "error";
/** An event as it is built, before the request's id is put on it. */
type EventOfThisRequest = RequestEvent extends infer Each
  ? Each extends RequestEvent
    ? Omit<Each, "requestId">
    : never
  : never;

/** One request, from its first attempt to its result. */
class RequestRun {
  private readonly marks: RequestMarks = { requestId: randomUUID(), idempotencyKey: randomUUID() };
  private readonly attempts: AttemptRecord[] = [];
  private readonly startedAt = Date.now();
  private readonly deadline: number;
  private piecesHandedOnThisAttempt: string[] = [];

  constructor(
    private readonly operation: Operation,
    private readonly parts: RunParts,
  ) {
    this.deadline = this.startedAt + parts.policy.totalBudgetMs;
  }

  async run(): Promise<RunResult> {
    const sent = { ...this.operation.describe(this.marks), policy: this.parts.policy };
    this.record("info", { name: EventName.RequestStarted }, sent);
    try {
      const answer = await this.failureHandling().execute(({ signal }) => this.attempt(signal));
      this.record(
        "info",
        { name: EventName.RequestSucceeded, ...this.totals() },
        { status: answer.status },
      );
      return { requestId: this.marks.requestId, answer, attempts: this.attempts };
    } catch (error) {
      const failure = this.failureFrom(error);
      this.record("error", {
        name: EventName.RequestFailed,
        ...this.totals(),
        reason: failure.name,
      });
      throw failure;
    }
  }

  /** Three layers: the total time limit, the retries inside it, the limit on each attempt. */
  private failureHandling() {
    const { policy } = this.parts;
    const retries = retry(
      handleWhen((error) => this.isWorthRetrying(error)),
      {
        // cockatiel counts retries, not attempts.
        maxAttempts: policy.maxAttempts - 1,
        backoff: new DelegateBackoff(({ result }) => waitOf(result)),
      },
    );
    retries.onRetry(({ delay }) => this.recordRetry(delay));
    // Cooperative: the limit cancels the operation, and the attempt itself reports what happened.
    const totalLimit = timeout(policy.totalBudgetMs, TimeoutStrategy.Cooperative);
    const attemptLimit = timeout(policy.attemptTimeoutMs, TimeoutStrategy.Cooperative);
    return wrap(totalLimit, retries, attemptLimit);
  }

  private async attempt(signal: AbortSignal): Promise<AttemptOutcome> {
    const attempt = this.attempts.length + 1;
    const sentAt = new Date();
    this.piecesHandedOnThisAttempt = [];
    this.record("debug", { name: EventName.AttemptStarted, attempt });
    const handOnToken = (text: string) => this.handOn(text);
    const outcome = this.asItEnded(
      await this.operation.attempt({ ...this.marks, signal, handOnToken }),
    );
    const answeredAt = new Date();
    const durationMs = answeredAt.getTime() - sentAt.getTime();
    const record = { ...this.marks, attempt, sentAt, answeredAt, durationMs, ...outcome };
    this.attempts.push(record);
    this.recordAttempt(record);
    if (record.kind !== AttemptOutcomeKind.Answered)
      throw new AttemptFailure(record, this.waitAfter(record));
    return outcome;
  }

  // The log gets a piece's length, not its text: a completed answer is logged whole with its
  // attempt, and the text of one that broke off is kept on the attempt (asItEnded).
  private handOn(text: string): void {
    this.piecesHandedOnThisAttempt.push(text);
    const { requestId } = this.marks;
    this.parts.logger.trace(EventName.Token, { requestId, length: text.length });
    this.tellListener({ name: EventName.Token, text, requestId });
  }

  /** Names what really ended a failed attempt: the total limit, or a break after tokens. */
  private asItEnded(outcome: AttemptOutcome): AttemptOutcome {
    if (outcome.kind === AttemptOutcomeKind.Answered) return outcome;
    // The caller may already have shown the tokens, so a repeat would show them twice.
    if (this.piecesHandedOnThisAttempt.length > 0) {
      const textHandedOn = this.piecesHandedOnThisAttempt.join("");
      return { ...outcome, kind: AttemptOutcomeKind.StreamBroken, textHandedOn };
    }
    const totalLimitPassed = Date.now() >= this.deadline;
    if (outcome.kind !== AttemptOutcomeKind.TimedOut || !totalLimitPassed) return outcome;
    return { ...outcome, kind: AttemptOutcomeKind.CutShortByTotalLimit };
  }

  private waitAfter(record: AttemptRecord): number {
    const asked = record.headers?.["retry-after"];
    if (asked && WHOLE_SECONDS.test(asked)) return Number(asked) * MS_PER_SECOND;
    const nominal = this.parts.policy.firstBackoffMs * 2 ** (record.attempt - 1);
    return Math.round(nominal * (SHORTEST_WAIT_FACTOR + Math.random() * WAIT_SPREAD));
  }

  private isWorthRetrying(error: unknown): boolean {
    if (!(error instanceof AttemptFailure)) return false;
    const waitFitsTheTotal = Date.now() + error.waitBeforeRetryMs < this.deadline;
    return KINDS_WORTH_RETRYING.has(error.record.kind) && waitFitsTheTotal;
  }

  private failureFrom(error: unknown): Error {
    if (!(error instanceof AttemptFailure))
      return error instanceof Error ? error : new Error(String(error));
    const Failure = FAILURE_OF_KIND.get(error.record.kind) ?? RequestBudgetSpentError;
    return new Failure(this.attempts);
  }

  private totals(): { attempts: number; totalMs: number } {
    return { attempts: this.attempts.length, totalMs: Date.now() - this.startedAt };
  }

  private recordRetry(waitMs: number): void {
    const event = {
      name: EventName.RetryScheduled,
      attempt: this.attempts.length,
      waitMs,
    } as const;
    this.record("debug", event, { budgetLeftMs: this.deadline - Date.now() });
  }

  private recordAttempt(record: AttemptRecord): void {
    const answered = record.status !== undefined || record.kind === AttemptOutcomeKind.Answered;
    const name = answered ? EventName.AttemptAnswered : EventName.AttemptFailed;
    const level = record.kind === AttemptOutcomeKind.Answered ? "debug" : "warn";
    // The event carries the summary; the log also gets the whole answer.
    this.record(level, { name, ...summaryOf(record) }, { ...record });
  }

  /** Writes the event to the log, with anything more the log should hold, and tells the listener. */
  private record(level: LogLevelName, event: EventOfThisRequest, moreForTheLog: object = {}): void {
    const { name, ...fields } = event;
    const { requestId } = this.marks;
    this.parts.logger[level](name, { requestId, ...fields, ...moreForTheLog });
    this.tellListener({ ...event, requestId } as RequestEvent);
  }

  // A listener is the caller's screen. Its failure must not fail the request.
  private tellListener(event: RequestEvent): void {
    try {
      this.parts.onEvent?.(event);
    } catch (error) {
      this.parts.logger.error(EventName.ListenerFailed, {
        requestId: event.requestId,
        error: String(error),
      });
    }
  }
}

function summaryOf(record: AttemptRecord): AttemptSummary {
  const { attempt, durationMs, kind, status, error } = record;
  return {
    attempt,
    durationMs,
    outcome: kind,
    ...(status === undefined ? {} : { status }),
    ...(error ? { error } : {}),
  };
}

function waitOf(result: unknown): number {
  const error = (result as { error?: unknown }).error;
  return error instanceof AttemptFailure ? error.waitBeforeRetryMs : 0;
}
