/**
 * OpenAI's answer to an embeddings request, in the shape the installed package declares for it
 * (`CreateEmbeddingResponse` in node_modules/openai/resources/embeddings.d.ts): a list of
 * embeddings, each with its vector and the index of the input it belongs to.
 */

export interface EmbeddingOfOneInput {
  object: "embedding";
  index: number;
  embedding: number[];
}

/** The answer for one vector per input, listed in the order of the inputs. */
export function embeddingsAnswer(model: string, vectors: readonly number[][]) {
  return embeddingsAnswerListing(
    model,
    vectors.map((embedding, index) => ({ object: "embedding", index, embedding })),
  );
}

/** The answer holding exactly the embeddings given, in the order given. */
export function embeddingsAnswerListing(model: string, data: readonly EmbeddingOfOneInput[]) {
  return {
    object: "list",
    data,
    model,
    usage: { prompt_tokens: 8, total_tokens: 8 },
  };
}
