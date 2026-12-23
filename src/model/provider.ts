import type { ProviderLimits } from "../config/config.ts";
import type { Operation } from "../requester/requester.ts";

/** What is asked of a model. Nothing here belongs to one provider. */
export interface ModelRequest {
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
  /** One call to one of its models, for the requester to attempt, retry and record. */
  operationFor(model: string, request: ModelRequest): Operation;
  /** The text in the body of an answered attempt. Empty when it holds none. */
  textOf(answerBody: unknown): string;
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
