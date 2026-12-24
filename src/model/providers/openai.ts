import OpenAI, { APIError } from "openai";
import type { Response, ResponseStreamEvent } from "openai/resources/responses/responses";
import type {
  ModelNameSetting,
  ProviderLimitSettings,
  ProviderLimits,
} from "../../config/config.ts";
import { AttemptOutcomeKind } from "../../events/events.ts";
import {
  type AttemptContext,
  type AttemptOutcome,
  describeError,
  kindOfFailedStatus,
  type Operation,
  type RequestMarks,
} from "../../requester/requester.ts";
import type { ModelProvider, ModelRequest } from "../provider.ts";

const PROVIDER_NAME = "openai";
const MODELS = ["gpt-5.5"] as const;
/** The models that write, for whoever must know them before a provider is made, such as a price list. */
export const OPENAI_WRITING_MODELS: readonly string[] = MODELS;

/** The model that turns text into vectors, and the variable that replaces it (plans/15-smoke-and-evals.md). */
export const OPENAI_EMBEDDING_MODEL_SETTING: ModelNameSetting = {
  variable: "OPENAI_EMBEDDING_MODEL",
  defaultModel: "text-embedding-3-small",
};

/**
 * This provider's limits, and the variable that sets each (plans/07-agentic-request-handler.md).
 * It states none of the requester's four limits itself, so each one not set by its variable is
 * the requester's own.
 */
export const OPENAI_LIMIT_SETTINGS: ProviderLimitSettings = {
  defaults: { requestPolicy: {}, slowAlertMs: 5_000 },
  requestPolicyVariables: {
    attemptTimeoutMs: "OPENAI_ATTEMPT_TIMEOUT_MS",
    maxAttempts: "OPENAI_MAX_ATTEMPTS",
    totalBudgetMs: "OPENAI_TOTAL_BUDGET_MS",
    firstBackoffMs: "OPENAI_FIRST_BACKOFF_MS",
  },
  slowAlertVariable: "OPENAI_SLOW_ALERT_MS",
};

export interface OpenAiProviderParts {
  apiKey: string;
  limits: ProviderLimits;
  /** Where the API is. Left out, the package's own address. */
  baseUrl?: string;
  /** On: each request carries its kind as the cache key, and cached tokens are read back. */
  promptCaching: boolean;
  /** The model that turns text into vectors. Left out, this module's default. */
  embeddingModel?: string;
}

const TEXT_DELTA_EVENT = "response.output_text.delta";
const COMPLETED_EVENT = "response.completed";
const FAILED_EVENT = "response.failed";
const INCOMPLETE_EVENT = "response.incomplete";
const NO_REASON_GIVEN = "no reason given";
const STATUS_OF_A_COMPLETED_STREAM = 200;

export class OpenAiProvider implements ModelProvider {
  readonly name = PROVIDER_NAME;
  readonly models: readonly string[] = MODELS;
  readonly limits: ProviderLimits;
  readonly promptCaching: boolean;
  readonly embeddingModels: readonly string[];
  private readonly client: OpenAI;

  constructor(parts: OpenAiProviderParts) {
    this.limits = parts.limits;
    this.promptCaching = parts.promptCaching;
    this.embeddingModels = [parts.embeddingModel ?? OPENAI_EMBEDDING_MODEL_SETTING.defaultModel];
    this.client = new OpenAI({
      apiKey: parts.apiKey,
      baseURL: parts.baseUrl,
      // The requester owns every retry and every time limit, so each attempt it counts is one
      // call on the wire. The package's own retries are switched off, and each call is ended by
      // the requester's signal.
      maxRetries: 0,
    });
  }

  operationFor(model: string, request: ModelRequest): Operation {
    return {
      // Exactly what goes out, but for the key and the headers the package adds of its own.
      describe: (marks) => ({
        provider: PROVIDER_NAME,
        model,
        body: this.bodyFor(model, request),
        headers: headersFor(marks),
      }),
      attempt: (context) => this.attempt(model, request, context),
    };
  }

  textOf(answerBody: unknown): string {
    return outputItemsOf(answerBody).flatMap(textPartsOf).join("");
  }

  embeddingOperationFor(model: string, texts: readonly string[]): Operation {
    return {
      describe: (marks) => ({
        provider: PROVIDER_NAME,
        model,
        body: embeddingsBodyFor(model, texts),
        headers: headersFor(marks),
      }),
      attempt: (context) => this.embeddingAttempt(model, texts, context),
    };
  }

  vectorsOf(answerBody: unknown): number[][] {
    return embeddingsOf(answerBody)
      .sort((earlier, later) => earlier.index - later.index)
      .map((embedding) => embedding.embedding);
  }

  private async embeddingAttempt(
    model: string,
    texts: readonly string[],
    context: AttemptContext,
  ): Promise<AttemptOutcome> {
    try {
      const { data, response } = await this.client.embeddings
        .create(embeddingsBodyFor(model, texts), {
          signal: context.signal,
          headers: headersFor(context),
        })
        .withResponse();
      return { kind: AttemptOutcomeKind.Answered, status: response.status, body: data };
    } catch (error) {
      return outcomeOfFailure(error, context.signal);
    }
  }

  cachedInputTokensOf(answerBody: unknown): number | undefined {
    const usage = isRecord(answerBody) ? answerBody.usage : undefined;
    const details = isRecord(usage) ? usage.input_tokens_details : undefined;
    const cached = isRecord(details) ? details.cached_tokens : undefined;
    return typeof cached === "number" ? cached : undefined;
  }

  /**
   * The instructions go ahead of the input, so every request of one kind opens with the same
   * bytes, which is the part OpenAI can serve from its cache. OpenAI caches a long enough
   * opening on its own; the key, the request's kind, routes requests of one kind together so
   * that the opening is more often found.
   */
  bodyFor(model: string, { kind, instructions, input }: ModelRequest) {
    const body = { model, instructions, input, stream: true } as const;
    return this.promptCaching ? { ...body, prompt_cache_key: kind } : body;
  }

  private async attempt(
    model: string,
    request: ModelRequest,
    context: AttemptContext,
  ): Promise<AttemptOutcome> {
    try {
      return await this.streamedAnswer(model, request, context);
    } catch (error) {
      return outcomeOfFailure(error, context.signal);
    }
  }

  private async streamedAnswer(
    model: string,
    request: ModelRequest,
    context: AttemptContext,
  ): Promise<AttemptOutcome> {
    const stream = await this.client.responses.create(this.bodyFor(model, request), {
      signal: context.signal,
      headers: headersFor(context),
    });
    for await (const event of stream) {
      if (event.type === TEXT_DELTA_EVENT) context.handOnToken(event.delta);
      const outcome = outcomeOfFinalEvent(event);
      if (outcome) return outcome;
    }
    return {
      kind: AttemptOutcomeKind.ConnectionFailed,
      error: "The stream ended before the response completed.",
    };
  }
}

// The package sends no idempotency key of its own for this client, so the marks go as headers.
function headersFor(marks: RequestMarks): Record<string, string> {
  return { "X-Request-Id": marks.requestId, "Idempotency-Key": marks.idempotencyKey };
}

/** The outcome a stream's last event carries; undefined for every event before it. */
function outcomeOfFinalEvent(event: ResponseStreamEvent): AttemptOutcome | undefined {
  if (event.type === COMPLETED_EVENT) return outcomeOfCompleted(event.response);
  if (event.type === FAILED_EVENT) return outcomeOfFailed(event.response);
  if (event.type === INCOMPLETE_EVENT) return outcomeOfIncomplete(event.response);
  return undefined;
}

function outcomeOfCompleted(response: Response): AttemptOutcome {
  return {
    kind: AttemptOutcomeKind.Answered,
    status: STATUS_OF_A_COMPLETED_STREAM,
    body: response,
  };
}

// The service gave up on the response, so another attempt may fare better.
function outcomeOfFailed(response: Response): AttemptOutcome {
  const reason = response.error?.message ?? NO_REASON_GIVEN;
  return {
    kind: AttemptOutcomeKind.AnsweredUnavailable,
    body: response,
    error: `The service reported that the response failed: ${reason}`,
  };
}

// The service cut the answer short on purpose (a length limit, a filter). Asked again the same
// way it would be cut short the same way, so this is not retried.
function outcomeOfIncomplete(response: Response): AttemptOutcome {
  const reason = response.incomplete_details?.reason ?? NO_REASON_GIVEN;
  return {
    kind: AttemptOutcomeKind.AnsweredRejected,
    body: response,
    error: `The service ended the response incomplete: ${reason}`,
  };
}

function outcomeOfFailure(error: unknown, signal: AbortSignal): AttemptOutcome {
  if (signal.aborted) return { kind: AttemptOutcomeKind.TimedOut, error: describeError(error) };
  if (error instanceof APIError && typeof error.status === "number") {
    const headers = Object.fromEntries(error.headers ?? []);
    return {
      kind: kindOfFailedStatus(error.status),
      status: error.status,
      headers,
      body: error.error ?? error.message,
    };
  }
  return { kind: AttemptOutcomeKind.ConnectionFailed, error: describeError(error) };
}

function outputItemsOf(answerBody: unknown): unknown[] {
  const output = isRecord(answerBody) ? answerBody.output : undefined;
  return Array.isArray(output) ? output : [];
}

function textPartsOf(outputItem: unknown): string[] {
  const content = isRecord(outputItem) ? outputItem.content : undefined;
  if (!Array.isArray(content)) return [];
  return content.flatMap((part) =>
    isRecord(part) && typeof part.text === "string" ? [part.text] : [],
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Floats asked for by name: left unasked, the package asks for base64 and decodes it itself, so
// the body on the wire would differ from the body described for the record.
function embeddingsBodyFor(model: string, texts: readonly string[]) {
  const encoding: "float" = "float";
  return { model, input: [...texts], encoding_format: encoding };
}

interface EmbeddingOfOneText {
  index: number;
  embedding: number[];
}

function embeddingsOf(answerBody: unknown): EmbeddingOfOneText[] {
  const data = isRecord(answerBody) ? answerBody.data : undefined;
  return Array.isArray(data) ? data.filter(isEmbeddingOfOneText) : [];
}

function isEmbeddingOfOneText(value: unknown): value is EmbeddingOfOneText {
  return isRecord(value) && typeof value.index === "number" && Array.isArray(value.embedding);
}
