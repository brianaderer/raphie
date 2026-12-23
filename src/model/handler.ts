import type { Alerter } from "../alerts/alerter.ts";
import {
  AttemptOutcomeKind,
  type AttemptSummary,
  EventName,
  type RequestEvent,
  type RequestEventListener,
} from "../events/events.ts";
import type { AttemptRecord, Requester } from "../requester/requester.ts";
import type { ModelCandidate, ModelChooser } from "./chooser.ts";
import type { ModelProvider, ModelRequest } from "./provider.ts";
import type { ModelCallTally, ModelFigures } from "./tally.ts";

/**
 * The one way the tool asks a language model for something. It names the provider and the
 * model; the requester does the request (plans/07-agentic-request-handler.md).
 */

export interface ModelAnswer {
  text: string;
  provider: string;
  model: string;
  requestId: string;
  attempts: AttemptRecord[];
}

export interface CandidateFigures extends ModelFigures {
  provider: string;
  model: string;
}

export interface ModelRequestHandlerParts {
  providers: readonly ModelProvider[];
  chooser: ModelChooser;
  tally: ModelCallTally;
  alerter: Alerter;
  requester: Requester;
}

/** The model answered, and its answer held no text. */
export class ModelAnswerEmptyError extends Error {
  constructor(candidate: ModelCandidate) {
    super(`${nameOf(candidate)} answered with no text.`);
    this.name = "ModelAnswerEmptyError";
  }
}

const ALERT_SOURCE = "model";

export class ModelRequestHandler {
  constructor(private readonly parts: ModelRequestHandlerParts) {}

  async complete(request: ModelRequest, onEvent?: RequestEventListener): Promise<ModelAnswer> {
    const chosen = this.parts.chooser.choose(this.candidates(), this.parts.tally);
    const { provider, model } = chosen;
    const { requestId, answer, attempts } = await this.parts.requester.run(
      provider.operationFor(model, request),
      {
        limits: provider.limits.requestPolicy,
        onEvent: (event) => {
          // The caller first, so nothing in our own bookkeeping costs it an event; and the
          // bookkeeping whatever the caller does, so a listener that throws costs no record.
          try {
            onEvent?.(event);
          } finally {
            this.keep(event, chosen);
          }
        },
      },
    );
    const text = provider.textOf(answer.body);
    if (text === "") throw new ModelAnswerEmptyError(chosen);
    return { text, provider: provider.name, model, requestId, attempts };
  }

  /** Speed and failures of every model that could be chosen, for whoever decides between them. */
  figures(): CandidateFigures[] {
    return this.candidates().map(({ provider, model }) => ({
      provider: provider.name,
      model,
      ...this.parts.tally.figuresFor(provider.name, model),
    }));
  }

  private candidates(): ModelCandidate[] {
    return this.parts.providers.flatMap((provider) =>
      provider.models.map((model) => ({ provider, model })),
    );
  }

  /** Each finished attempt goes into the tally and is reported to the alerter. */
  private keep(event: RequestEvent, candidate: ModelCandidate): void {
    if (event.name !== EventName.AttemptAnswered && event.name !== EventName.AttemptFailed) return;
    const { provider, model } = candidate;
    this.parts.alerter.reportCall(
      {
        source: ALERT_SOURCE,
        subject: nameOf(candidate),
        durationMs: event.durationMs,
        failed: event.outcome !== AttemptOutcomeKind.Answered,
        detail: detailOf(event),
      },
      provider.limits.slowAlertMs,
    );
    this.parts.tally.record({
      provider: provider.name,
      model,
      durationMs: event.durationMs,
      outcome: event.outcome,
    });
  }
}

function nameOf(candidate: ModelCandidate): string {
  return `${candidate.provider.name} ${candidate.model}`;
}

function detailOf(attempt: AttemptSummary): string {
  const status = attempt.status === undefined ? "" : ` (${attempt.status})`;
  const reason = attempt.error === undefined ? "" : `: ${attempt.error}`;
  return `attempt ${attempt.attempt}: ${attempt.outcome}${status}${reason}`;
}
