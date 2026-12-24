/**
 * The names of everything that happens to a request, and the typed events that carry them.
 * Shared by the requester that emits them, the model handler that passes them on, the command
 * line that shows them and the logger that records them, so one event has one name everywhere
 * (plans/01-requester.md, Streaming).
 */

export enum EventName {
  RequestStarted = "request started",
  AttemptStarted = "attempt started",
  AttemptAnswered = "attempt answered",
  AttemptFailed = "attempt failed",
  RetryScheduled = "retry scheduled",
  Token = "token",
  RequestSucceeded = "request succeeded",
  RequestFailed = "request failed",
  AlertRaised = "alert raised",
  AlertNotDelivered = "alert not delivered",
  ListenerFailed = "event listener failed",
  GuardsStreaming = "guards streaming",
  GuardsChecking = "guards checking",
  GuardsReject = "guards reject",
  GuardsPass = "guards pass",
  HintsRequested = "hints requested",
  HintsReceived = "hints received",
  HintsUnavailable = "hints unavailable",
  DraftRequested = "draft requested",
}

export enum AttemptOutcomeKind {
  /** A usable answer. The only outcome that is a success. */
  Answered = "answered",
  /** The service could not serve it now: a 408, 429 or 5xx, or a response it reported as failed. */
  AnsweredUnavailable = "answered, unavailable",
  /** Any other answer, or a response the service ended incomplete: a repeat cannot help. */
  AnsweredRejected = "answered, rejected",
  /** A 2xx whose body is not JSON: the service answered, but not with something usable. */
  AnsweredUnreadable = "answered, body is not JSON",
  TimedOut = "no answer within the attempt's time limit",
  CutShortByTotalLimit = "cut short by the request's total time limit",
  ConnectionFailed = "connection failed",
  /** The answer stopped part-way, after some of it had already been handed to the caller. */
  StreamBroken = "the answer broke off after part of it was handed on",
}

/** One attempt as an event describes it. The whole answer is in the log, not in the event. */
export interface AttemptSummary {
  attempt: number;
  durationMs: number;
  outcome: AttemptOutcomeKind;
  status?: number;
  /** The error's text, when there was no answer or the service said why it gave up on one. */
  error?: string;
}

interface OfOneRequest {
  requestId: string;
}

export type RequestEvent = OfOneRequest &
  (
    | { name: EventName.RequestStarted }
    | { name: EventName.AttemptStarted; attempt: number }
    | ({ name: EventName.AttemptAnswered } & AttemptSummary)
    | ({ name: EventName.AttemptFailed } & AttemptSummary)
    | { name: EventName.RetryScheduled; attempt: number; waitMs: number }
    | { name: EventName.Token; text: string }
    | { name: EventName.RequestSucceeded; attempts: number; totalMs: number }
    | { name: EventName.RequestFailed; attempts: number; totalMs: number; reason: string }
  );

export type RequestEventListener = (event: RequestEvent) => void;

/** One way a draft broke one of the brief's rules, as the guards report it (plans/12-guards.md). */
export interface GuardsIssue {
  /** The name of the condition that found it. */
  condition: string;
  /** The rule, in the brief's words. */
  rule: string;
  /** The part of the draft that broke the rule: the sentence or sentences, whole. */
  excerpt: string;
  /** What is wrong with that part, in one plain sentence. */
  explanation: string;
}

interface OfOneDraft {
  /** 1 for the first draft of a run, one more for each draft written after a rejection. */
  draftNumber: number;
}

/** What the guards report about one draft, in order: streaming, checking, then reject or pass. */
export type GuardsEvent = OfOneDraft &
  (
    | { name: EventName.GuardsStreaming }
    | { name: EventName.GuardsChecking }
    | { name: EventName.GuardsReject; issues: GuardsIssue[] }
    | { name: EventName.GuardsPass }
  );

export type GuardsEventListener = (event: GuardsEvent) => void;

/**
 * What the email graph's hints step reports, in order: the helper is being asked, then what it
 * gave, or that it gave nothing and why (plans/10-agent.md). The helper's own request events
 * come between the two.
 */
export type HintsEvent =
  | { name: EventName.HintsRequested; companyName: string }
  | {
      name: EventName.HintsReceived;
      /** Which of the three treatments the confidence earned (src/agent/confidence.ts). */
      treatment: string;
      /** Absent when the helper gave none. */
      confidence?: number;
    }
  | { name: EventName.HintsUnavailable; reason: string };

/**
 * What the email graph's write step reports: the model is being asked for a draft, numbered as
 * the guards number it. The model's own request events follow it.
 */
export type DraftEvent = { name: EventName.DraftRequested; draftNumber: number };
