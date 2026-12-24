import { type Alerter, alertDetailOf } from "../alerts/alerter.ts";
import {
  AttemptOutcomeKind,
  type AttemptSummary,
  EventName,
  type RequestEvent,
  type RequestEventListener,
} from "../events/events.ts";
import { keepingTheFirstFailure } from "../failures/first-failure.ts";
import {
  type AttemptContext,
  type AttemptOutcome,
  type AttemptRecord,
  attemptsCarriedBy,
  type Operation,
  type Requester,
  type RequestMarks,
} from "../requester/requester.ts";
import {
  type ModelCandidate,
  type ModelChoice,
  type ModelChooser,
  NamedModelChooser,
} from "./chooser.ts";
import {
  durationOfAttempts,
  type EmbeddingListeners,
  type ModelEmbeddings,
  ModelEmbeddingsMissingError,
} from "./embeddings.ts";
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

/** A call as it would go out: to which provider and model, with exactly which body. */
export interface DescribedCall {
  provider: string;
  model: string;
  body: unknown;
}

/** A request to a model once it has ended, answered or not, with every attempt it made. */
export interface FinishedCall {
  provider: string;
  model: string;
  /** Exactly what the provider sent, as it describes it; the same on every attempt. */
  sent: Record<string, unknown>;
  attempts: AttemptRecord[];
}

/** One completion once it has ended. */
export interface FinishedModelCall extends FinishedCall {
  request: ModelRequest;
}

/** What a request is told while it runs, and once it has ended. */
interface CallListeners {
  onEvent?: RequestEventListener;
  onCallFinished?: (call: FinishedCall) => Promise<void>;
}

/** What the caller of a completion is told while it runs and once it has ended. */
export interface CompletionListeners {
  onEvent?: RequestEventListener;
  /**
   * Told once the request has ended, before the completion answers or fails, so that a record
   * kept of it is complete. A failure here fails the completion.
   */
  onCallFinished?: (call: FinishedModelCall) => Promise<void>;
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
  /**
   * The chooser of the model that writes. Embeddings are always chosen by the chooser given, so
   * a handler kept to one model for its completions still embeds.
   */
  private readonly completionChooser: ModelChooser;

  constructor(
    private readonly parts: ModelRequestHandlerParts,
    keptChoice?: ModelChoice,
  ) {
    this.completionChooser =
      keptChoice === undefined ? parts.chooser : new NamedModelChooser(keptChoice);
  }

  /** The model a completion would go to now: what a run saves so that its resume asks the same. */
  chosenModel(): ModelChoice {
    const { provider, model } = this.chosenCandidate();
    return { provider: provider.name, model };
  }

  /**
   * The same handler, its completions kept to the model named, whatever its chooser would choose.
   * A model no provider offers any more raises ModelNotOfferedError before anything is sent.
   */
  keptTo(choice: ModelChoice): ModelRequestHandler {
    return new ModelRequestHandler(this.parts, choice);
  }

  async complete(request: ModelRequest, listeners: CompletionListeners = {}): Promise<ModelAnswer> {
    const chosen = this.chosenCandidate();
    const { provider, model } = chosen;
    const operation = new OperationKeepingItsLastOutcome(provider.operationFor(model, request));
    const { requestId, answer, attempts } = await this.runHandingOver(chosen, operation, {
      onEvent: listeners.onEvent,
      onCallFinished: async (call) => listeners.onCallFinished?.({ ...call, request }),
    });
    const text = provider.textOf(answer.body);
    if (text === "") throw new ModelAnswerEmptyError(chosen);
    return { text, provider: provider.name, model, requestId, attempts };
  }

  /**
   * What complete would send for the request, without sending it: the provider and model it
   * would choose now, and the body. Rebuilding a call from a run's record uses it.
   */
  callFor(request: ModelRequest): DescribedCall {
    const { provider, model } = this.chosenCandidate();
    return { provider: provider.name, model, body: provider.bodyFor(model, request) };
  }

  /** Speed and failures of every model that could be chosen, for whoever decides between them. */
  figures(): CandidateFigures[] {
    return this.candidates().map(({ provider, model }) => ({
      provider: provider.name,
      model,
      ...this.parts.tally.figuresFor(provider.name, model),
    }));
  }

  /**
   * One vector per text, from a model that embeds, under the same limits, retries, record, tally
   * and alerts as a completion. Raises a failure that carries every attempt.
   */
  async embed(
    texts: readonly string[],
    listeners: EmbeddingListeners = {},
  ): Promise<ModelEmbeddings> {
    const chosen = this.parts.chooser.choose(this.embeddingCandidates(), this.parts.tally);
    const { provider, model } = chosen;
    const operation = new OperationKeepingItsLastOutcome(
      provider.embeddingOperationFor(model, texts),
    );
    const { requestId, answer, attempts } = await this.runHandingOver(chosen, operation, {
      onEvent: listeners.onEvent,
      onCallFinished: async (call) => listeners.onCallFinished?.({ ...call, texts }),
    });
    const vectors = provider.vectorsOf(answer.body);
    if (vectors.length !== texts.length) {
      const counts = { vectorCount: vectors.length, textCount: texts.length };
      throw new ModelEmbeddingsMissingError({ subject: nameOf(chosen), ...counts, attempts });
    }
    const durationMs = durationOfAttempts(attempts);
    return { vectors, provider: provider.name, model, requestId, durationMs, attempts };
  }

  /**
   * Runs the request, then hands the finished call, with every attempt, to the listener before
   * answering or raising; a request that made no attempt has no call to hand over.
   */
  private async runHandingOver(
    chosen: ModelCandidate,
    operation: OperationKeepingItsLastOutcome,
    listeners: CallListeners,
  ) {
    const handOver = (attempts: AttemptRecord[]) =>
      handOverFinishedCall(listeners, { chosen, operation, attempts });
    const ran = await this.run(chosen, operation, listeners).catch(async (failure: unknown) => {
      await keepingTheFirstFailure(failure, () => handOver(attemptsCarriedBy(failure)));
      throw failure;
    });
    await handOver(ran.attempts);
    return ran;
  }

  private run(
    chosen: ModelCandidate,
    operation: OperationKeepingItsLastOutcome,
    listeners: RequestListeners,
  ) {
    return this.parts.requester.run(operation, {
      limits: chosen.provider.limits.requestPolicy,
      onEvent: (event) => {
        // The caller first, so nothing in our own bookkeeping costs it an event; and the
        // bookkeeping whatever the caller does, so a listener that throws costs no record.
        try {
          listeners.onEvent?.(event);
        } finally {
          this.keepIfAttemptEnded(event, chosen, operation.lastOutcome);
        }
      },
    });
  }

  private chosenCandidate(): ModelCandidate {
    return this.completionChooser.choose(this.candidates(), this.parts.tally);
  }

  private candidates(): ModelCandidate[] {
    return candidatesOffering(this.parts.providers, (provider) => provider.models);
  }

  private embeddingCandidates(): ModelCandidate[] {
    return candidatesOffering(this.parts.providers, (provider) => provider.embeddingModels);
  }

  /** Each ended attempt is reported to the alerter and goes into the tally. */
  private keepIfAttemptEnded(
    event: RequestEvent,
    candidate: ModelCandidate,
    outcome?: AttemptOutcome,
  ): void {
    if (event.name !== EventName.AttemptAnswered && event.name !== EventName.AttemptFailed) return;
    this.reportToAlerter(event, candidate);
    this.recordInTally(event, candidate, outcome);
  }

  private reportToAlerter(attempt: AttemptSummary, candidate: ModelCandidate): void {
    const call = {
      source: ALERT_SOURCE,
      subject: nameOf(candidate),
      durationMs: attempt.durationMs,
      failed: attempt.outcome !== AttemptOutcomeKind.Answered,
      detail: alertDetailOf(attempt),
    };
    this.parts.alerter.reportCall(call, candidate.provider.limits.slowAlertMs);
  }

  private recordInTally(
    attempt: AttemptSummary,
    { provider, model }: ModelCandidate,
    outcome?: AttemptOutcome,
  ): void {
    this.parts.tally.record({
      provider: provider.name,
      model,
      durationMs: attempt.durationMs,
      outcome: attempt.outcome,
      ...cachedTokensFigure(provider, outcome),
    });
  }
}

/** What the caller of any request is told while it runs. */
type RequestListeners = Pick<CallListeners, "onEvent">;

/** A request's call once it has ended, with the operation that can say exactly what it sent. */
interface EndedCall {
  chosen: ModelCandidate;
  operation: Operation;
  attempts: AttemptRecord[];
}

/** Tells the caller of the ended call, with exactly what was sent; not when nothing was. */
async function handOverFinishedCall(
  listeners: CallListeners,
  { chosen, operation, attempts }: EndedCall,
): Promise<void> {
  const [first] = attempts;
  if (first === undefined) return;
  const { provider, model } = chosen;
  const sent = operation.describe(first);
  await listeners.onCallFinished?.({ provider: provider.name, model, sent, attempts });
}

function candidatesOffering(
  providers: readonly ModelProvider[],
  modelsOf: (provider: ModelProvider) => readonly string[],
): ModelCandidate[] {
  return providers.flatMap((provider) => modelsOf(provider).map((model) => ({ provider, model })));
}

/**
 * The provider's operation, keeping the outcome of the attempt that ended last. The requester
 * tells of an ended attempt as soon as the attempt returns, so when the handler hears of it this
 * is that attempt's outcome, whose body the tally reads the cached tokens from.
 */
class OperationKeepingItsLastOutcome implements Operation {
  lastOutcome: AttemptOutcome | undefined;

  constructor(private readonly operation: Operation) {}

  describe(marks: RequestMarks): Record<string, unknown> {
    return this.operation.describe(marks);
  }

  async attempt(context: AttemptContext): Promise<AttemptOutcome> {
    this.lastOutcome = await this.operation.attempt(context);
    return this.lastOutcome;
  }
}

/** The tally's cached-token figure: only when the chosen provider's caching is on and the answer gave one. */
function cachedTokensFigure(
  provider: ModelProvider,
  outcome: AttemptOutcome | undefined,
): { cachedInputTokens?: number } {
  if (!provider.promptCaching) return {};
  const cachedInputTokens = provider.cachedInputTokensOf(outcome?.body);
  return cachedInputTokens === undefined ? {} : { cachedInputTokens };
}

function nameOf(candidate: ModelCandidate): string {
  return `${candidate.provider.name} ${candidate.model}`;
}
