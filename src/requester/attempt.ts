import { AttemptOutcomeKind } from "../events/events.ts";

/** One HTTP exchange, and what became of it (plans/01-requester.md). */

export interface OutgoingRequest {
  method: string;
  url: string;
  headers?: Record<string, string>;
  /** Sent as JSON. */
  body?: unknown;
}

export interface ReceivedResponse {
  status: number;
  headers: Record<string, string>;
  /** The body parsed as JSON. */
  body: unknown;
}

export { AttemptOutcomeKind };

export interface AttemptOutcome {
  kind: AttemptOutcomeKind;
  status?: number;
  headers?: Record<string, string>;
  /** The whole body: parsed when it is JSON, otherwise as text. */
  body?: unknown;
  /** The error's text, when there was no answer or the service said why it gave up on one. */
  error?: string;
  /**
   * The text handed on before an answer broke off part-way. Each piece is logged only by its
   * length, so this is where the log keeps the text of an answer that never completed.
   */
  textHandedOn?: string;
}

/** What marks every attempt of one request, so a service and the log can tell them together. */
export interface RequestMarks {
  requestId: string;
  /** The same on every attempt, so a service that honours it can tell a repeat from a new request. */
  idempotencyKey: string;
}

/** One attempt as it is kept in a failure and in the log, with the marks it was sent under. */
export interface AttemptRecord extends AttemptOutcome, RequestMarks {
  attempt: number;
  /** When the attempt began, to the millisecond. */
  sentAt: Date;
  /** When it ended: answered, or given up on. */
  answeredAt: Date;
  durationMs: number;
}

export interface AttemptContext extends RequestMarks {
  /** Aborted when the attempt's time limit, or the request's, runs out. */
  signal: AbortSignal;
  /** Hands a piece of the answer to the caller while the rest is still arriving. */
  handOnToken(text: string): void;
}

/**
 * Something the requester can attempt, retry and record. Sending an HTTP request is one;
 * a provider's call through its own package is another (plans/07-agentic-request-handler.md).
 */
export interface Operation {
  /** What is being sent, for the log. */
  describe(marks: RequestMarks): Record<string, unknown>;
  /** Makes one attempt. Never throws: every way it can go is an outcome. */
  attempt(context: AttemptContext): Promise<AttemptOutcome>;
}

const STATUSES_WORTH_RETRYING = new Set([408, 429]);
const FIRST_SERVER_ERROR_STATUS = 500;

export function httpExchange(request: OutgoingRequest): Operation {
  return {
    describe: (marks) => ({ ...marked(request, marks) }),
    attempt: (context) => exchange(marked(request, context), context.signal),
  };
}

function marked(request: OutgoingRequest, marks: RequestMarks): OutgoingRequest {
  return { ...request, headers: { ...request.headers, ...markHeadersOf(marks) } };
}

/** The headers that carry a request's marks, the same for every operation that sends them. */
export function markHeadersOf(marks: RequestMarks): Record<string, string> {
  return { "X-Request-Id": marks.requestId, "Idempotency-Key": marks.idempotencyKey };
}

async function exchange(request: OutgoingRequest, signal: AbortSignal): Promise<AttemptOutcome> {
  try {
    const answer = await fetch(request.url, {
      method: request.method,
      headers: { "Content-Type": "application/json", ...request.headers },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      signal,
    });
    return outcomeOfAnswer(answer.status, Object.fromEntries(answer.headers), await answer.text());
  } catch (error) {
    const kind = signal.aborted ? AttemptOutcomeKind.TimedOut : AttemptOutcomeKind.ConnectionFailed;
    return { kind, error: describeError(error) };
  }
}

function outcomeOfAnswer(
  status: number,
  headers: Record<string, string>,
  text: string,
): AttemptOutcome {
  const json = parsedJson(text);
  const body = json.isJson ? json.value : text;
  return { kind: kindOfAnswer(status, json.isJson), status, headers, body };
}

function kindOfAnswer(status: number, bodyIsJson: boolean): AttemptOutcomeKind {
  if (status >= 200 && status < 300) {
    return bodyIsJson ? AttemptOutcomeKind.Answered : AttemptOutcomeKind.AnsweredUnreadable;
  }
  return kindOfFailedStatus(status);
}

/** Whether a status that is not a success says "try again" or "the request is wrong". */
export function kindOfFailedStatus(status: number): AttemptOutcomeKind {
  const isUnavailable = status >= FIRST_SERVER_ERROR_STATUS || STATUSES_WORTH_RETRYING.has(status);
  return isUnavailable
    ? AttemptOutcomeKind.AnsweredUnavailable
    : AttemptOutcomeKind.AnsweredRejected;
}

function parsedJson(text: string): { isJson: true; value: unknown } | { isJson: false } {
  try {
    return { isJson: true, value: JSON.parse(text) };
  } catch {
    return { isJson: false };
  }
}

// fetch wraps the real reason ("ECONNREFUSED ...") as the cause of a bare "fetch failed".
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  return error.cause instanceof Error ? `${error.message}: ${error.cause.message}` : error.message;
}
