import type { EmbeddingListeners, ModelEmbeddings } from "../model/embeddings.ts";
import { cosineSimilarity } from "../similarity/cosine.ts";

/**
 * The alignment score: a quick embedding check of a finished email, returned with it and never
 * used to reject it (plans/12-guards.md, The alignment score). A stub, kept simple.
 */

/** What the score needs of the model request handler: one embeddings request for many texts. */
export interface Embedder {
  embed(texts: readonly string[], listeners?: EmbeddingListeners): Promise<ModelEmbeddings>;
}

/** A finished email, and the texts the model was given that it is measured against. */
export interface FinishedEmailToScore {
  /** What the model wrote, without the greeting and the sign-off the program adds. */
  body: string;
  /** The `tone` segment's text the model was given. */
  toneAskedFor: string;
  /** The `tone` segment's text for the tone that was not asked for. */
  toneNotAskedFor: string;
  /** The `company_info` segment's text, as the model was given it. */
  companyInfo: string;
}

/**
 * Two numbers and the model that made them, or none and why. toneAlignment is positive when the
 * body is nearer the tone asked for than the other; inputOutputCorrelation is higher the more
 * the body is about the company it was told of. Neither is read against a fixed bar.
 */
export type AlignmentScore = AlignmentScored | AlignmentUnavailable;

export interface AlignmentScored {
  kind: "scored";
  toneAlignment: number;
  inputOutputCorrelation: number;
  embeddingModel: string;
}

export interface AlignmentUnavailable {
  kind: "unavailable";
  reason: string;
}

/** An email with no body has nothing to measure; scoring one is a mistake in the caller. */
export class EmptyBodyError extends Error {
  constructor() {
    super("The email's body is empty, so it has no alignment to score.");
    this.name = "EmptyBodyError";
  }
}

export async function scoreAlignment(
  embedder: Embedder,
  email: FinishedEmailToScore,
): Promise<AlignmentScore> {
  if (email.body.trim() === "") throw new EmptyBodyError();
  const { body, toneAskedFor, toneNotAskedFor, companyInfo } = email;
  let embeddings: ModelEmbeddings;
  try {
    embeddings = await embedder.embed([body, toneAskedFor, toneNotAskedFor, companyInfo]);
  } catch (error) {
    // The owner ruled that this score does not gate: no email is held back for it. So a failed
    // embeddings request, its retries spent, is the one failure here turned into a value the
    // caller can show beside the email, rather than raised to fail the run.
    return unavailable(error);
  }
  return scoresOf(embeddings);
}

// The vectors come back in the order of the texts sent, one each; the handler raises otherwise.

function scoresOf({ vectors, model }: ModelEmbeddings): AlignmentScored {
  const [body = [], toneAskedFor = [], toneNotAskedFor = [], companyInfo = []] = vectors;
  return {
    kind: "scored",
    toneAlignment: cosineSimilarity(body, toneAskedFor) - cosineSimilarity(body, toneNotAskedFor),
    inputOutputCorrelation: cosineSimilarity(body, companyInfo),
    embeddingModel: model,
  };
}

function unavailable(error: unknown): AlignmentUnavailable {
  const reason = error instanceof Error ? error.message : String(error);
  return { kind: "unavailable", reason };
}
