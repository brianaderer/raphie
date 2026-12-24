import { scoreAlignment } from "../guards/alignment.ts";
import { cosineSimilarity } from "../similarity/cosine.ts";
import { paragraphsOf } from "./paragraphs.ts";
import type { VectorBook } from "./vector-book.ts";

/**
 * The suite's scores of one email (plans/15-smoke-and-evals.md, The scores): each a cosine
 * similarity, or a difference of two, from vectors the embedding model returned. Taken for the
 * whole body and, when the body has the three paragraphs it is told to have, for each paragraph:
 * against the paragraph in the same place in the case's sample, and for tone and input.
 */

export const SCORE = {
  sample: "similarity to the sample",
  tone: "tone alignment",
  input: "input-output correlation",
} as const;

export interface TextsToScore {
  /** What the model wrote, without the greeting and the sign-off. */
  body: string;
  /** The `tone` segment's text the model was given, and the other tone's. */
  toneAskedFor: string;
  toneNotAskedFor: string;
  /** The `company_info` segment's text, as the model was given it. */
  companyInfo: string;
  /** The body of the case's sample email, when the case has one. */
  sample?: string;
}

export type Scores = Record<string, number>;

const PARAGRAPHS_SCORED = 3;

/** Every text the scores need a vector of. */
export function textsToEmbed(texts: TextsToScore): string[] {
  const { body, toneAskedFor, toneNotAskedFor, companyInfo, sample } = texts;
  const sampleTexts = sample === undefined ? [] : [sample, ...scoredParagraphsOf(sample)];
  return [
    body,
    ...scoredParagraphsOf(body),
    toneAskedFor,
    toneNotAskedFor,
    companyInfo,
    ...sampleTexts,
  ];
}

export async function scoresOf(texts: TextsToScore, book: VectorBook): Promise<Scores> {
  // Checked first: the alignment arithmetic turns a missing vector into "no score", which here
  // would hide a mistake in the caller.
  for (const text of textsToEmbed(texts)) book.vectorOf(text);
  const parts = [
    { suffix: "", body: texts.body },
    ...scoredParagraphsOf(texts.body).map(asParagraph),
  ];
  const scores: Scores = {};
  for (const part of parts) Object.assign(scores, await alignmentOf(part, texts, book));
  if (texts.sample !== undefined)
    Object.assign(scores, sampleScoresOf(texts.body, texts.sample, book));
  return scores;
}

interface ScoredPart {
  suffix: string;
  body: string;
}

function asParagraph(paragraph: string, index: number): ScoredPart {
  return { suffix: `, paragraph ${index + 1}`, body: paragraph };
}

async function alignmentOf(
  part: ScoredPart,
  texts: TextsToScore,
  book: VectorBook,
): Promise<Scores> {
  const alignment = await scoreAlignment(book, { ...texts, body: part.body });
  if (alignment.kind === "unavailable") throw new Error(alignment.reason);
  return {
    [`${SCORE.tone}${part.suffix}`]: alignment.toneAlignment,
    [`${SCORE.input}${part.suffix}`]: alignment.inputOutputCorrelation,
  };
}

/** The whole body against the whole sample, and each paragraph against the one in its place. */
function sampleScoresOf(body: string, sample: string, book: VectorBook): Scores {
  const sampleParagraphs = scoredParagraphsOf(sample);
  const paragraphPairs = scoredParagraphsOf(body).flatMap((paragraph, index) => {
    const its = sampleParagraphs[index];
    return its === undefined ? [] : [{ ...asParagraph(paragraph, index), sample: its }];
  });
  const pairs = [{ suffix: "", body, sample }, ...paragraphPairs];
  return Object.fromEntries(
    pairs.map((pair) => [
      `${SCORE.sample}${pair.suffix}`,
      cosineSimilarity(book.vectorOf(pair.body), book.vectorOf(pair.sample)),
    ]),
  );
}

/** The paragraphs that are scored one by one: those of a body of three, and none of any other. */
function scoredParagraphsOf(text: string): string[] {
  const paragraphs = paragraphsOf(text);
  return paragraphs.length === PARAGRAPHS_SCORED ? paragraphs : [];
}
