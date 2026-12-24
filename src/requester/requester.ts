import { randomUUID } from "node:crypto";
import type { RequestPolicy } from "../config/config.ts";
import type { RequestEventListener } from "../events/events.ts";
import type { Logger } from "../logger/logger.ts";
import {
  type AttemptOutcome,
  AttemptOutcomeKind,
  type AttemptRecord,
  httpExchange,
  type Operation,
  type OutgoingRequest,
  type ReceivedResponse,
  type RequestMarks,
} from "./attempt.ts";
import { type Limits, limitsOf } from "./limits.ts";
import { RequestRecord, type RequestTotals } from "./request-record.ts";

export {
  type AttemptContext,
  type AttemptOutcome,
  AttemptOutcomeKind,
  type AttemptRecord,
  describeError,
  kindOfFailedStatus,
  markHeadersOf,
  type Operation,
  type OutgoingRequest,
  type ReceivedResponse,
  type RequestMarks,
} from "./attempt.ts";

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

/** Every way a request fails once it has been attempted; each carries every attempt it made. */
export abstract class RequestFailure extends Error {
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

/**
 * The attempts a failure carries: a request's failure, or another error that kept them, such as an
 * answer that held too few vectors. None when it failed before its first attempt.
 */
export function attemptsCarriedBy(failure: unknown): AttemptRecord[] {
  const attempts = (failure as { attempts?: unknown } | undefined)?.attempts;
  return Array.isArray(attempts) ? attempts : [];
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

/** One request, from its first attempt to its result. */
class RequestRun {
  private readonly marks: RequestMarks = { requestId: randomUUID(), idempotencyKey: randomUUID() };
  private readonly attempts: AttemptRecord[] = [];
  private readonly startedAt = Date.now();
  private readonly deadline: number;
  private readonly record: RequestRecord;
  private piecesHandedOnThisAttempt: string[] = [];

  constructor(
    private readonly operation: Operation,
    private readonly parts: RunParts,
  ) {
    this.deadline = this.startedAt + parts.policy.totalBudgetMs;
    const { logger, onEvent } = parts;
    this.record = new RequestRecord({ requestId: this.marks.requestId, logger, onEvent });
  }

  async run(): Promise<RunResult> {
    this.record.started({ ...this.operation.describe(this.marks), policy: this.parts.policy });
    try {
      const answer = await this.limits().execute((signal) => this.attempt(signal));
      this.record.succeeded(this.totals(), answer.status);
      return { requestId: this.marks.requestId, answer, attempts: this.attempts };
    } catch (error) {
      const failure = this.failureFrom(error);
      this.record.failed(this.totals(), failure.name);
      throw failure;
    }
  }

  private limits(): Limits {
    return limitsOf(this.parts.policy, {
      isWorthRetrying: (failure) => this.isWorthRetrying(failure),
      waitBeforeRetryingMs: waitCarriedBy,
      onRetryScheduled: (waitMs) =>
        this.record.retryScheduled({
          attempt: this.attempts.length,
          waitMs,
          budgetLeftMs: this.deadline - Date.now(),
        }),
    });
  }

  private async attempt(signal: AbortSignal): Promise<AttemptOutcome> {
    const attempt = this.attempts.length + 1;
    const sentAt = new Date();
    this.piecesHandedOnThisAttempt = [];
    this.record.attemptStarted(attempt);
    const handOnToken = (text: string) => this.handOn(text);
    const outcome = this.asItEnded(
      await this.operation.attempt({ ...this.marks, signal, handOnToken }),
    );
    const answeredAt = new Date();
    const durationMs = answeredAt.getTime() - sentAt.getTime();
    const record = { ...this.marks, attempt, sentAt, answeredAt, durationMs, ...outcome };
    this.attempts.push(record);
    this.record.attemptEnded(record);
    if (record.kind !== AttemptOutcomeKind.Answered)
      throw new AttemptFailure(record, waitBeforeRetrying(record, this.parts.policy));
    return outcome;
  }

  private handOn(text: string): void {
    this.piecesHandedOnThisAttempt.push(text);
    this.record.tokenHandedOn(text);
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

  private isWorthRetrying(failure: unknown): boolean {
    if (!(failure instanceof AttemptFailure)) return false;
    const waitFitsTheTotal = Date.now() + failure.waitBeforeRetryMs < this.deadline;
    return KINDS_WORTH_RETRYING.has(failure.record.kind) && waitFitsTheTotal;
  }

  private failureFrom(error: unknown): Error {
    if (!(error instanceof AttemptFailure))
      return error instanceof Error ? error : new Error(String(error));
    const Failure = FAILURE_OF_KIND.get(error.record.kind) ?? RequestBudgetSpentError;
    return new Failure(this.attempts);
  }

  private totals(): RequestTotals {
    return { attempts: this.attempts.length, totalMs: Date.now() - this.startedAt };
  }
}

/** The service's own wait when it asks for one in whole seconds; otherwise the doubling backoff. */
function waitBeforeRetrying(record: AttemptRecord, policy: RequestPolicy): number {
  const asked = record.headers?.["retry-after"];
  if (asked && WHOLE_SECONDS.test(asked)) return Number(asked) * MS_PER_SECOND;
  const nominal = policy.firstBackoffMs * 2 ** (record.attempt - 1);
  return Math.round(nominal * (SHORTEST_WAIT_FACTOR + Math.random() * WAIT_SPREAD));
}

function waitCarriedBy(failure: unknown): number {
  return failure instanceof AttemptFailure ? failure.waitBeforeRetryMs : 0;
}
