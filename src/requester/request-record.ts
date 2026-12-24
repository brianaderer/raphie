import {
  type AttemptSummary,
  EventName,
  type RequestEvent,
  type RequestEventListener,
} from "../events/events.ts";
import type { Logger } from "../logger/logger.ts";
import { AttemptOutcomeKind, type AttemptRecord } from "./attempt.ts";

/**
 * What is written to the log and told to the listener about one request, as each thing happens
 * to it (plans/01-requester.md). The log gets each event with anything more it should hold; the
 * listener gets the event alone.
 */

export interface RequestRecordParts {
  requestId: string;
  logger: Logger;
  onEvent: RequestEventListener | undefined;
}

/** How many attempts a request made and how long it took, as its last event gives them. */
export interface RequestTotals {
  attempts: number;
  totalMs: number;
}

export interface ScheduledRetry {
  /** The attempt that is being retried. */
  attempt: number;
  waitMs: number;
  budgetLeftMs: number;
}

type LogLevelName = "trace" | "debug" | "info" | "warn" | "error";
/** An event as it is built, before the request's id is put on it. */
type EventOfThisRequest = RequestEvent extends infer Each
  ? Each extends RequestEvent
    ? Omit<Each, "requestId">
    : never
  : never;

export class RequestRecord {
  constructor(private readonly parts: RequestRecordParts) {}

  /** The first line: what was sent, and the limits in force. */
  started(sent: object): void {
    this.write("info", { name: EventName.RequestStarted }, sent);
  }

  attemptStarted(attempt: number): void {
    this.write("debug", { name: EventName.AttemptStarted, attempt });
  }

  // The log gets a piece's length, not its text: a completed answer is logged whole with its
  // attempt, and the text of one that broke off is kept on the attempt.
  tokenHandedOn(text: string): void {
    const { requestId } = this.parts;
    this.parts.logger.trace(EventName.Token, { requestId, length: text.length });
    this.tellListener({ name: EventName.Token, text, requestId });
  }

  attemptEnded(record: AttemptRecord): void {
    const answered = record.status !== undefined || record.kind === AttemptOutcomeKind.Answered;
    const name = answered ? EventName.AttemptAnswered : EventName.AttemptFailed;
    const level = record.kind === AttemptOutcomeKind.Answered ? "debug" : "warn";
    // The event carries the summary; the log also gets the whole answer.
    this.write(level, { name, ...summaryOf(record) }, { ...record });
  }

  retryScheduled({ attempt, waitMs, budgetLeftMs }: ScheduledRetry): void {
    this.write("debug", { name: EventName.RetryScheduled, attempt, waitMs }, { budgetLeftMs });
  }

  succeeded(totals: RequestTotals, status: number | undefined): void {
    this.write("info", { name: EventName.RequestSucceeded, ...totals }, { status });
  }

  failed(totals: RequestTotals, reason: string): void {
    this.write("error", { name: EventName.RequestFailed, ...totals, reason });
  }

  private write(level: LogLevelName, event: EventOfThisRequest, moreForTheLog: object = {}): void {
    const { name, ...fields } = event;
    const { requestId } = this.parts;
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
