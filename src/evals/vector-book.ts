import type { Embedder } from "../guards/alignment.ts";
import type { ModelEmbeddings } from "../model/embeddings.ts";

/**
 * The vectors the suite has asked for, by the exact text embedded. Every text a score needs is
 * learned first, in as few embedding requests through the handler as can be; scoring then reads
 * the vectors back from here, so the guards' own alignment arithmetic (src/guards/alignment.ts)
 * runs on them without another request.
 */

/** One embedding request made, and the tokens its answer reported. */
export interface EmbeddingCallMade {
  model: string;
  inputTokens: number;
}

/** A text was asked for that was never learned: a mistake in the caller, so no score is left out. */
export class UnknownTextError extends Error {
  constructor(text: string) {
    super(`No vector was learned for the text "${text.slice(0, 60)}".`);
    this.name = "UnknownTextError";
  }
}

const KNOWN_ALREADY_REQUEST_ID = "known already";

export class VectorBook implements Embedder {
  private readonly learned = new Map<string, number[]>();
  private model = "";

  constructor(private readonly embedder: Embedder) {}

  /** Embeds, in one request, each text not yet known; answers the request made, or none. */
  async learn(texts: readonly string[]): Promise<EmbeddingCallMade[]> {
    const unknown = [...new Set(texts)].filter((text) => !this.learned.has(text));
    if (unknown.length === 0) return [];
    const embeddings = await this.embedder.embed(unknown);
    unknown.forEach((text, index) => {
      this.learned.set(text, embeddings.vectors[index] ?? []);
    });
    this.model = embeddings.model;
    return [{ model: embeddings.model, inputTokens: inputTokensOf(embeddings) }];
  }

  /** The learned vectors of the texts, in their order, in the handler's shape. */
  async embed(texts: readonly string[]): Promise<ModelEmbeddings> {
    return {
      vectors: texts.map((text) => this.vectorOf(text)),
      provider: "",
      model: this.model,
      requestId: KNOWN_ALREADY_REQUEST_ID,
      durationMs: 0,
      attempts: [],
    };
  }

  /** The learned vector of one text; raises for a text never learned. */
  vectorOf(text: string): number[] {
    const vector = this.learned.get(text);
    if (vector === undefined) throw new UnknownTextError(text);
    return vector;
  }
}

/** The tokens the answered attempt reported; OpenAI's embeddings answer counts them as prompt tokens. */
function inputTokensOf(embeddings: ModelEmbeddings): number {
  const usage = (embeddings.attempts.at(-1)?.body as { usage?: { prompt_tokens?: unknown } })
    ?.usage;
  return typeof usage?.prompt_tokens === "number" ? usage.prompt_tokens : 0;
}
