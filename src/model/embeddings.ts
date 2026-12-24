import type { RequestEventListener } from "../events/events.ts";
import type { AttemptRecord } from "../requester/requester.ts";
import type { FinishedCall } from "./handler.ts";

/**
 * What the model request handler answers an embedding request with, and how that request can
 * fail beyond the requester's own failures (plans/15-smoke-and-evals.md, Edge contracts).
 */

/** One vector per text asked about, in the order of the texts, with what produced them. */
export interface ModelEmbeddings {
  vectors: number[][];
  provider: string;
  model: string;
  requestId: string;
  /** From the first attempt sent to the last one answered, waits between attempts included. */
  durationMs: number;
  attempts: AttemptRecord[];
}

/** One embeddings request once it has ended, answered or not, with every attempt it made. */
export interface FinishedEmbeddingCall extends FinishedCall {
  texts: readonly string[];
}

/** What the caller of an embedding request is told while it runs and once it has ended. */
export interface EmbeddingListeners {
  /** The answer is not streamed, so no event carries tokens. */
  onEvent?: RequestEventListener;
  /**
   * Told once the request has ended, before the vectors are returned or the failure raised, so
   * that a record kept of it is complete. A failure here fails the request.
   */
  onCallFinished?: (call: FinishedEmbeddingCall) => Promise<void>;
}

export interface MissingVectors {
  /** The provider and model that answered, as the alerts name them. */
  subject: string;
  vectorCount: number;
  textCount: number;
  attempts: AttemptRecord[];
}

/** The model answered, and its answer did not hold one vector for each text. */
export class ModelEmbeddingsMissingError extends Error {
  readonly attempts: AttemptRecord[];

  constructor(missing: MissingVectors) {
    super(
      `${missing.subject} answered with ${missing.vectorCount} vector(s) for ${missing.textCount} text(s).`,
    );
    this.name = "ModelEmbeddingsMissingError";
    this.attempts = missing.attempts;
  }
}

/** How long a request took, from its attempts; zero when it made none. */
export function durationOfAttempts(attempts: readonly AttemptRecord[]): number {
  const [first] = attempts;
  const last = attempts.at(-1);
  if (first === undefined || last === undefined) return 0;
  return last.answeredAt.getTime() - first.sentAt.getTime();
}
