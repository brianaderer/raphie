import {
  EventName,
  type GuardsEventListener,
  type GuardsIssue,
  type RequestEvent,
} from "../events/events.ts";
import type { Condition, Verdict } from "./condition.ts";

/**
 * The guards: they take the stream of events of one model request, collect its text into a
 * draft, and once the request has succeeded run every condition on the whole email. They report
 * what they found and do nothing more: no checkpoint, no request to the model, no count of
 * drafts (plans/12-guards.md).
 */

/** Text the program writes around the model's draft, such as the greeting and the sign-off. */
export interface EmailFrame {
  opening: string;
  closing: string;
}

export const NO_FRAME: EmailFrame = { opening: "", closing: "" };

export interface DraftToCheck {
  /** Given by the caller; the guards do not count drafts. */
  number: number;
  events: AsyncIterable<RequestEvent>;
  frame: EmailFrame;
}

export interface GuardsReport {
  draftNumber: number;
  /** The whole email the conditions were run on: the frame and the draft. */
  email: string;
  passed: boolean;
  verdicts: Verdict[];
  issues: GuardsIssue[];
}

/** The request ended without succeeding, so its draft was not checked. */
export class DraftNotCompletedError extends Error {
  constructor(draftNumber: number, reason: string) {
    super(`Draft ${draftNumber} was not checked: ${reason}.`);
    this.name = "DraftNotCompletedError";
  }
}

/** The request succeeded with no text, and an empty draft is never a pass. */
export class EmptyDraftError extends Error {
  constructor(draftNumber: number) {
    super(`Draft ${draftNumber} was not checked: the model's answer held no text.`);
    this.name = "EmptyDraftError";
  }
}

/** A condition's own code raised. A check that could not run is never a pass. */
export class ConditionCouldNotRunError extends Error {
  constructor(
    readonly condition: string,
    cause: unknown,
  ) {
    super(`The guards' condition "${condition}" could not run: ${messageOf(cause)}`, { cause });
    this.name = "ConditionCouldNotRunError";
  }
}

const STREAM_ENDED_EARLY = "the stream ended before the request succeeded";

export class Guards {
  constructor(private readonly conditions: readonly Condition[]) {}

  async check(draft: DraftToCheck, onEvent: GuardsEventListener): Promise<GuardsReport> {
    const draftNumber = draft.number;
    const text = await collectDraft(draft, onEvent);
    onEvent({ name: EventName.GuardsChecking, draftNumber });
    const email = emailOf(draft.frame, text);
    const verdicts = await Promise.all(
      this.conditions.map((condition) => run(condition, email, text)),
    );
    const issues = verdicts.flatMap((verdict) => verdict.issues);
    const passed = issues.length === 0;
    onEvent(
      passed
        ? { name: EventName.GuardsPass, draftNumber }
        : { name: EventName.GuardsReject, draftNumber, issues },
    );
    return { draftNumber, email, passed, verdicts, issues };
  }
}

/** The draft's text, once its request has succeeded; raises if it ended any other way. */
async function collectDraft(draft: DraftToCheck, onEvent: GuardsEventListener): Promise<string> {
  const pieces: string[] = [];
  for await (const event of draft.events) {
    if (event.name === EventName.Token) {
      if (pieces.length === 0)
        onEvent({ name: EventName.GuardsStreaming, draftNumber: draft.number });
      pieces.push(event.text);
    }
    if (event.name === EventName.RequestFailed) {
      throw new DraftNotCompletedError(draft.number, event.reason);
    }
    if (event.name === EventName.RequestSucceeded) return completedText(draft.number, pieces);
  }
  throw new DraftNotCompletedError(draft.number, STREAM_ENDED_EARLY);
}

function completedText(draftNumber: number, pieces: string[]): string {
  const text = pieces.join("");
  if (text.trim() === "") throw new EmptyDraftError(draftNumber);
  return text;
}

/** Each part on a line of its own, so the greeting and the sign-off are sentences of their own. */
function emailOf(frame: EmailFrame, text: string): string {
  return [frame.opening, text, frame.closing].filter((part) => part !== "").join("\n");
}

async function run(condition: Condition, email: string, draft: string): Promise<Verdict> {
  try {
    return await condition.check(email, draft);
  } catch (failure) {
    throw new ConditionCouldNotRunError(condition.name, failure);
  }
}

function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure);
}
