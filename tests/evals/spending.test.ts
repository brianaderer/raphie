import { describe, expect, test } from "vitest";
import {
  CallKind,
  modelsWithoutAPrice,
  SpendingLimit,
  type TokensUsed,
} from "../../src/evals/spending.ts";

const PRICES = {
  writer: { inputPerMillion: 2, outputPerMillion: 10 },
  embedder: { inputPerMillion: 1, outputPerMillion: 0 },
};
const MAX_DRAFTS = 3;

function writing(inputTokens: number, outputTokens: number): TokensUsed {
  return { kind: CallKind.Writing, model: "writer", inputTokens, outputTokens };
}

function embedding(inputTokens: number): TokensUsed {
  return { kind: CallKind.Embedding, model: "embedder", inputTokens, outputTokens: 0 };
}

describe("the spending of a suite run", () => {
  test("is counted from the tokens each answer reported, at the set prices", () => {
    const limit = new SpendingLimit(1, PRICES);
    limit.record([writing(100_000, 10_000), embedding(1_000_000)]);
    // 0.1 million input at $2 and 0.01 million output at $10, then 1 million at $1.
    expect(limit.spentUsd).toBeCloseTo(0.2 + 0.1 + 1);
  });

  test("allows another pass while what is spent and a pass's worst case stay within the limit", () => {
    const limit = new SpendingLimit(1, PRICES);
    limit.record([writing(100_000, 0), embedding(100_000)]);
    // Spent 0.3; the worst case is three drafts at the largest writing call, 0.2 each, and one
    // embedding request at the largest seen, 0.1: 0.3 + 0.6 + 0.1 is exactly the limit.
    expect(limit.allowsAnotherPass(MAX_DRAFTS)).toBe(true);
  });

  test("starts no pass whose worst case would cross the limit", () => {
    const limit = new SpendingLimit(1, PRICES);
    limit.record([writing(100_000, 1), embedding(100_000)]);
    expect(limit.allowsAnotherPass(MAX_DRAFTS)).toBe(false);
  });

  test("takes the largest call seen of each kind as the worst case, not the last", () => {
    const limit = new SpendingLimit(1, PRICES);
    limit.record([writing(100_000, 0)]);
    limit.record([writing(1, 0), embedding(100_001)]);
    expect(limit.allowsAnotherPass(MAX_DRAFTS)).toBe(false);
  });

  test("says how a stop reads to a person", () => {
    const limit = new SpendingLimit(0.5, PRICES);
    limit.record([writing(100_000, 0)]);
    expect(limit.stopReason(MAX_DRAFTS)).toBe(
      "The spending limit of $0.5 stopped the suite: $0.2 spent, and the next pass could cost up to $0.6 more.",
    );
  });
});

describe("the prices the suite needs", () => {
  test("names every model used that has no price", () => {
    expect(modelsWithoutAPrice(PRICES, ["writer", "other", "embedder", "third"])).toEqual([
      "other",
      "third",
    ]);
  });
});
