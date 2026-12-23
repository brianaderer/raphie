import type { ProviderLimits } from "../config/config.ts";
import type { Operation } from "../requester/requester.ts";

/**
 * What is asked of a model. Nothing here belongs to one provider.
 *
 * Arranged for caching (plans/07-agentic-request-handler.md): the instructions hold only what is
 * the same on every request of one kind, and are sent ahead of the input, which holds everything
 * that varies.
 */
export interface ModelRequest {
  /**
   * The caller's name for this sort of request, the same on every request built from the same
   * instructions. A provider that caches groups the requests of one kind by it.
   */
  kind: string;
  instructions: string;
  input: string;
}

/**
 * One company's models. Handed to the model request handler when it is made. A provider is the
 * only place that knows its wire format and the only place its package is imported.
 */
export interface ModelProvider {
  readonly name: string;
  /** The models it offers, by the names the provider knows them by. */
  readonly models: readonly string[];
  readonly limits: ProviderLimits;
  /**
   * Whether this provider asks its service to reuse a prompt's opening, and measures how much
   * was reused. The handler reads it from the provider it chose; no caller sets it.
   */
  readonly promptCaching: boolean;
  /** Exactly the body a call to the model with this request sends, built the same way each time. */
  bodyFor(model: string, request: ModelRequest): unknown;
  /** One call to one of its models, for the requester to attempt, retry and record. */
  operationFor(model: string, request: ModelRequest): Operation;
  /** The text in the body of an answered attempt. Empty when it holds none. */
  textOf(answerBody: unknown): string;
  /** The input tokens the service served from its cache, as the body reports them; undefined when it reports none. */
  cachedInputTokensOf(answerBody: unknown): number | undefined;
  /**
   * The models it offers that turn text into vectors. Kept apart from `models`, which write, so
   * an embedding request is never sent to a model that writes, nor a completion to one that embeds.
   */
  readonly embeddingModels: readonly string[];
  /** One embeddings request for every text given, for the requester to attempt, retry and record. */
  embeddingOperationFor(model: string, texts: readonly string[]): Operation;
  /** The vectors in the body of an answered attempt, one per text, in the order of the texts. */
  vectorsOf(answerBody: unknown): number[][];
}
