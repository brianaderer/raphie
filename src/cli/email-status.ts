import { HintTreatment } from "../agent/confidence.ts";
import type { EmailRunEvent } from "../agent/email-graph.ts";
import type { RequestPolicy } from "../config/config.ts";
import {
  AttemptOutcomeKind,
  type AttemptSummary,
  EventName,
  type GuardsIssue,
  type RequestEvent,
} from "../events/events.ts";
import { withSecretValuesRemoved } from "../logger/secrets.ts";

/**
 * What write-email shows while a run goes on, on standard error, from the run's events
 * (plans/02-command-line.md, What the person sees): the wait on the helper, what its hints add,
 * and each draft's status from the guards. The model's tokens are never shown, so no draft's
 * text appears while it is being written.
 */

export interface StatusLimits {
  /** The limits the helper is asked under. */
  helperPolicy: RequestPolicy;
  /** How long an attempt at the helper may go unanswered before the person is told it still waits. */
  helperSlowAlertMs: number;
}

/** What the printer is told of the run it shows. */
export interface StatusOptions {
  limits: StatusLimits;
  /** The line saying the helper's stand-in is answering, when it is. */
  standInLine?: string;
  /** Removed from every line shown: a rejected draft's issues quote what the model wrote. */
  secretValues?: readonly string[];
}

const TREATMENT_WORDS: Record<HintTreatment, string> = {
  [HintTreatment.KnownFacts]: "so every hint is given as fact",
  [HintTreatment.LikelyKind]: "so only the industry and the kind of company are given, as likely",
  [HintTreatment.NoHints]:
    "too little to go on, so the email is written from the description alone",
};

const MILLISECONDS_IN_A_SECOND = 1000;

/** Which service the request events now arriving belong to: the helper's come between the hints events. */
enum Asking {
  Helper = "helper",
  Model = "model",
}

export class EmailStatusPrinter {
  private asking = Asking.Model;
  private stillWaiting: NodeJS.Timeout | undefined;

  private readonly limits: StatusLimits;
  private readonly standInLines: string[];
  private readonly secretValues: readonly string[];

  constructor(options: StatusOptions) {
    this.limits = options.limits;
    this.standInLines = options.standInLine === undefined ? [] : [options.standInLine];
    this.secretValues = options.secretValues ?? [];
  }

  readonly print = (event: EmailRunEvent): void => {
    for (const line of this.linesFor(event)) {
      console.error(withSecretValuesRemoved(line, this.secretValues));
    }
  };

  /** Stops the timer of an attempt still being waited on. */
  stop(): void {
    clearTimeout(this.stillWaiting);
  }

  private linesFor(event: EmailRunEvent): string[] {
    switch (event.name) {
      case EventName.HintsRequested:
        this.asking = Asking.Helper;
        return [...this.standInLines, this.waitingLine(event.companyName)];
      case EventName.HintsReceived:
        this.asking = Asking.Model;
        return [hintsLine(event.confidence, event.treatment as HintTreatment)];
      case EventName.DraftRequested:
        return [`Draft ${event.draftNumber}: writing`];
      case EventName.GuardsChecking:
        return [`Draft ${event.draftNumber}: checking`];
      case EventName.GuardsPass:
        return [`Draft ${event.draftNumber}: passed`];
      case EventName.GuardsReject:
        return [`Draft ${event.draftNumber}: rejected`, ...event.issues.map(issueLine)];
      case EventName.GuardsStreaming:
        return [];
      default:
        return this.requestLines(event);
    }
  }

  private waitingLine(companyName: string): string {
    const { totalBudgetMs, attemptTimeoutMs } = this.limits.helperPolicy;
    const limits = `${seconds(totalBudgetMs)} seconds in all, at most ${seconds(attemptTimeoutMs)} for each attempt`;
    return `Asking the helper about ${companyName}. Waiting up to ${limits}.`;
  }

  /** A line for each attempt without a usable answer and each retry; none for a token. */
  private requestLines(event: RequestEvent): string[] {
    switch (event.name) {
      case EventName.AttemptStarted:
        this.waitOn(event.attempt);
        return [];
      case EventName.AttemptAnswered:
      case EventName.AttemptFailed:
        this.stop();
        return event.outcome === AttemptOutcomeKind.Answered ? [] : [this.attemptLine(event)];
      case EventName.RetryScheduled:
        return [`· ${this.asking}, retry in ${event.waitMs} ms`];
      default:
        return [];
    }
  }

  private attemptLine(attempt: AttemptSummary): string {
    const status = attempt.status === undefined ? "" : ` (${attempt.status})`;
    const outcome = `${attempt.outcome}${status}, ${attempt.durationMs} ms`;
    return `· ${this.asking}, attempt ${attempt.attempt}: ${outcome}`;
  }

  // The alerter speaks of a slow attempt only once it has ended, so a slow helper would be silence.
  private waitOn(attempt: number): void {
    if (this.asking !== Asking.Helper) return;
    const { helperSlowAlertMs } = this.limits;
    this.stillWaiting = setTimeout(() => {
      console.error(
        `Still waiting on the helper: attempt ${attempt} has taken more than ${helperSlowAlertMs} ms.`,
      );
    }, helperSlowAlertMs);
    this.stillWaiting.unref();
  }
}

function hintsLine(confidence: number | undefined, treatment: HintTreatment): string {
  const given = confidence === undefined ? "no confidence given" : `confidence ${confidence}`;
  return `Hints: ${given}, ${TREATMENT_WORDS[treatment]}.`;
}

function issueLine(issue: GuardsIssue): string {
  return `  - ${issue.rule}: "${issue.excerpt}" ${issue.explanation}`;
}

function seconds(milliseconds: number): number {
  return milliseconds / MILLISECONDS_IN_A_SECOND;
}
