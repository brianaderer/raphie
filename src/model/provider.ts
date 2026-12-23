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
  /** Exactly the body a call to the model with this request sends, built the same way each time. */
  bodyFor(model: string, request: ModelRequest): unknown;
  /** One call to one of its models, for the requester to attempt, retry and record. */
  operationFor(model: string, request: ModelRequest): Operation;
  /** The text in the body of an answered attempt. Empty when it holds none. */
  textOf(answerBody: unknown): string;
}
