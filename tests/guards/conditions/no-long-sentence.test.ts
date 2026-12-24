import { describe, expect, test } from "vitest";
import { noLongSentence } from "../../../src/guards/conditions/no-long-sentence.ts";

function sentenceOfWords(count: number): string {
  return `${Array.from({ length: count }, () => "word").join(" ")}.`;
}

describe("the rule against a sentence of more than 30 words", () => {
  test("passes a sentence of 30 words", async () => {
    const verdict = await noLongSentence.check(sentenceOfWords(30));
    expect(verdict).toEqual({ condition: "no long sentence", passed: true, issues: [] });
  });

  test("fails a sentence of 31 words, and the issue gives the sentence and its count", async () => {
    const long = sentenceOfWords(31);
    const verdict = await noLongSentence.check(`We help. ${long}`);
    expect(verdict).toMatchObject({ condition: "no long sentence", passed: false });
    expect(verdict.issues).toEqual([
      expect.objectContaining({
        condition: "no long sentence",
        rule: noLongSentence.rule,
        excerpt: long,
      }),
    ]);
    expect(verdict.issues[0]?.explanation).toContain("31 words");
  });
});
