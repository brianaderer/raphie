import { afterEach, describe, expect, test } from "vitest";
import { SCORE, scoresOf, type TextsToScore, textsToEmbed } from "../../src/evals/scores.ts";
import { UnknownTextError, VectorBook } from "../../src/evals/vector-book.ts";
import { EmbeddingsByText } from "../support/alignment-embeddings-server.ts";
import { failureOf } from "../support/failure-of.ts";
import { handlerAgainst } from "../support/model-handler.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const INTRODUCTION = "Raphie takes routine support work off a team.";
const PROBLEMS = "Riverline sees many withdrawal questions.";
const CALL = "Could we talk next week?";
const SAMPLE_INTRODUCTION = "I'm reaching out from Raphie.";
const SAMPLE_PROBLEMS = "Given Riverline's volume, small cuts matter.";
const SAMPLE_CALL = "Would you be open to a quick call?";
const DIRECT = "Direct tone.";
const WARM = "Warm tone.";
const COMPANY = "Riverline Sportsbook, a sportsbook.";

const body = (...paragraphs: string[]) => paragraphs.join("\n\n");
const BODY = body(INTRODUCTION, PROBLEMS, CALL);
const SAMPLE = body(SAMPLE_INTRODUCTION, SAMPLE_PROBLEMS, SAMPLE_CALL);

// Each paragraph points along one axis, and each sample paragraph along the same axis as the
// paragraph in its place, so every cosine below is a simple number.
const VECTOR_OF = new Map([
  [INTRODUCTION, [1, 0, 0]],
  [PROBLEMS, [0, 1, 0]],
  [CALL, [0, 0, 1]],
  [BODY, [1, 1, 1]],
  [SAMPLE_INTRODUCTION, [1, 0, 0]],
  [SAMPLE_PROBLEMS, [0, 1, 0]],
  [SAMPLE_CALL, [0, 0, 1]],
  [SAMPLE, [1, 1, 0]],
  [body(PROBLEMS, INTRODUCTION, CALL), [1, 1, 1]],
  [body(INTRODUCTION, `${PROBLEMS} ${CALL}`), [1, 1, 1]],
  [`${PROBLEMS} ${CALL}`, [0, 1, 1]],
  [DIRECT, [1, 0, 0]],
  [WARM, [0, 1, 0]],
  [COMPANY, [0, 1, 0]],
]);

const TEXTS: TextsToScore = {
  body: BODY,
  toneAskedFor: DIRECT,
  toneNotAskedFor: WARM,
  companyInfo: COMPANY,
  sample: SAMPLE,
};

let scratch: string | undefined;
let embeddings: EmbeddingsByText | undefined;

afterEach(async () => {
  await embeddings?.close();
  if (scratch) removeScratchFolder(scratch);
});

async function bookThroughTheHandler() {
  scratch = createScratchFolder("scores");
  embeddings = await EmbeddingsByText.start(VECTOR_OF);
  return { book: new VectorBook(handlerAgainst(embeddings.local, scratch).handler), embeddings };
}

async function scored(texts: TextsToScore) {
  const { book } = await bookThroughTheHandler();
  await book.learn(textsToEmbed(texts));
  return scoresOf(texts, book);
}

describe("the scores of a body of three paragraphs, for a case with a sample", () => {
  test("give the whole body against the whole sample, and each paragraph against the one in its place", async () => {
    const scores = await scored(TEXTS);
    expect(scores[SCORE.sample]).toBeCloseTo(2 / Math.sqrt(6));
    expect(scores[`${SCORE.sample}, paragraph 1`]).toBeCloseTo(1);
    expect(scores[`${SCORE.sample}, paragraph 2`]).toBeCloseTo(1);
    expect(scores[`${SCORE.sample}, paragraph 3`]).toBeCloseTo(1);
  });

  test("give tone alignment and input-output correlation for the body and for each paragraph", async () => {
    const scores = await scored(TEXTS);
    expect(scores[SCORE.tone]).toBeCloseTo(0);
    expect(scores[`${SCORE.tone}, paragraph 1`]).toBeCloseTo(1);
    expect(scores[`${SCORE.tone}, paragraph 2`]).toBeCloseTo(-1);
    expect(scores[SCORE.input]).toBeCloseTo(1 / Math.sqrt(3));
    expect(scores[`${SCORE.input}, paragraph 2`]).toBeCloseTo(1);
  });

  test("show the right parts in the wrong order as low paragraph scores", async () => {
    const scores = await scored({ ...TEXTS, body: body(PROBLEMS, INTRODUCTION, CALL) });
    expect(scores[`${SCORE.sample}, paragraph 1`]).toBeCloseTo(0);
    expect(scores[`${SCORE.sample}, paragraph 2`]).toBeCloseTo(0);
  });
});

describe("the scores of other bodies", () => {
  test("a body that does not have three paragraphs gets no paragraph scores, only the whole body's", async () => {
    const scores = await scored({ ...TEXTS, body: body(INTRODUCTION, `${PROBLEMS} ${CALL}`) });
    expect(Object.keys(scores).sort()).toEqual([SCORE.input, SCORE.sample, SCORE.tone].sort());
  });

  test("a case with no sample gets no similarity to a sample", async () => {
    const { sample: _sample, ...withoutSample } = TEXTS;
    const scores = await scored(withoutSample);
    expect(Object.keys(scores).some((name) => name.startsWith(SCORE.sample))).toBe(false);
    expect(scores[SCORE.tone]).toBeDefined();
  });
});

describe("the book of vectors", () => {
  test("embeds each text it does not know once, in one request through the handler", async () => {
    const { book, embeddings } = await bookThroughTheHandler();
    await book.learn([DIRECT, WARM, DIRECT]);
    await book.learn([WARM, COMPANY]);
    expect(embeddings.inputsReceived()).toEqual([[DIRECT, WARM], [COMPANY]]);
  });

  test("makes no request when it knows every text, and says it made none", async () => {
    const { book, embeddings } = await bookThroughTheHandler();
    await book.learn([DIRECT]);
    expect(await book.learn([DIRECT])).toEqual([]);
    expect(embeddings.inputsReceived()).toHaveLength(1);
  });

  test("answers what the call cost in tokens, as the answer reports them", async () => {
    const { book } = await bookThroughTheHandler();
    const [call] = await book.learn([DIRECT]);
    expect(call).toEqual({ model: "text-embedding-3-small", inputTokens: 8 });
  });

  test("refuses to score a text it was never given, rather than leave a score out", async () => {
    const { book } = await bookThroughTheHandler();
    expect(await failureOf(scoresOf(TEXTS, book))).toBeInstanceOf(UnknownTextError);
  });
});
