import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  type AlignmentScore,
  EmptyBodyError,
  type FinishedEmailToScore,
  scoreAlignment,
} from "../../src/guards/alignment.ts";
import { EmbeddingsByText } from "../support/alignment-embeddings-server.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServers, replyWith } from "../support/local-server.ts";
import { handlerAgainst } from "../support/model-handler.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const BODY = "We would take the repeat questions off your support team's desk.";
const DIRECT = "Direct. Say who you are and why you are writing.";
const WARM = "Warm. Open with a short, friendly line to the person.";
const COMPANY = "Riverline Freight, a shipping company with a busy support line.";

// Chosen so every cosine is a ratio of whole numbers: the body is (3, 4, 0), of length 5.
// Against direct (1, 0, 0) it is 3/5; against warm (0, 1, 0), 4/5; against the company's
// details (0, 4, 3), also of length 5, it is 16/25.
const VECTOR_OF = new Map([
  [BODY, [3, 4, 0]],
  [DIRECT, [1, 0, 0]],
  [WARM, [0, 1, 0]],
  [COMPANY, [0, 4, 3]],
]);
const SIMILARITY_TO_DIRECT = 3 / 5;
const SIMILARITY_TO_WARM = 4 / 5;
const SIMILARITY_TO_COMPANY = 16 / 25;

const ASKED_DIRECT: FinishedEmailToScore = {
  body: BODY,
  toneAskedFor: DIRECT,
  toneNotAskedFor: WARM,
  companyInfo: COMPANY,
};
const ASKED_WARM: FinishedEmailToScore = {
  ...ASKED_DIRECT,
  toneAskedFor: WARM,
  toneNotAskedFor: DIRECT,
};

let scratch: string;
let embeddings: EmbeddingsByText;
const servers = new LocalServers();

beforeEach(async () => {
  scratch = createScratchFolder("alignment");
  embeddings = await EmbeddingsByText.start(VECTOR_OF);
});

afterEach(async () => {
  await embeddings.close();
  await servers.closeAll();
  removeScratchFolder(scratch);
});

function scoreThroughTheHandler(email: FinishedEmailToScore): Promise<AlignmentScore> {
  return scoreAlignment(handlerAgainst(embeddings.local, scratch).handler, email);
}

describe("the alignment score of a finished email", () => {
  test("is the tone difference and the correlation with the company's details, with the model", async () => {
    const score = await scoreThroughTheHandler(ASKED_DIRECT);
    expect(score).toEqual({
      kind: "scored",
      toneAlignment: expect.closeTo(SIMILARITY_TO_DIRECT - SIMILARITY_TO_WARM, 12),
      inputOutputCorrelation: expect.closeTo(SIMILARITY_TO_COMPANY, 12),
      embeddingModel: "text-embedding-3-small",
    });
  });

  test("asks for every vector it needs in one request, through the handler", async () => {
    await scoreThroughTheHandler(ASKED_DIRECT);
    expect(embeddings.inputsReceived()).toEqual([[BODY, DIRECT, WARM, COMPANY]]);
  });

  test("changes the sign of the tone score when the tone asked for changes", async () => {
    const direct = await scoreThroughTheHandler(ASKED_DIRECT);
    const warm = await scoreThroughTheHandler(ASKED_WARM);
    expect(direct).toMatchObject({ toneAlignment: expect.closeTo(-0.2, 12) });
    expect(warm).toMatchObject({ toneAlignment: expect.closeTo(0.2, 12) });
  });
});

describe("when no score can be made", () => {
  test("an embedding service that fails on every attempt gives no score and the reason, raising nothing", async () => {
    const failing = await servers.answering(replyWith(503, { error: { message: "overloaded" } }));
    const { handler } = handlerAgainst(failing, scratch);
    const score = await scoreAlignment(handler, ASKED_DIRECT);
    expect(score).toEqual({
      kind: "unavailable",
      reason: expect.stringContaining("No usable answer after 3 attempt(s)"),
    });
    expect(failing.received).toHaveLength(3);
  });

  test("an empty body is refused by raising, before any request", async () => {
    const failure = await failureOf(scoreThroughTheHandler({ ...ASKED_DIRECT, body: "  \n " }));
    expect(failure).toBeInstanceOf(EmptyBodyError);
    expect(embeddings.inputsReceived()).toEqual([]);
  });
});
