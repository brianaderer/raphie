import type { RequestEventListener } from "../events/events.ts";
import type { AttemptRecord } from "../requester/requester.ts";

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

/** What the caller of an embedding request is told while it runs. The answer is not streamed. */
export interface EmbeddingListeners {
  onEvent?: RequestEventListener;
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
