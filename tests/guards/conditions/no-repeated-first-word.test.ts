import { describe, expect, test } from "vitest";
import { noRepeatedFirstWord } from "../../../src/guards/conditions/no-repeated-first-word.ts";

describe("the rule against two consecutive sentences starting with the same word", () => {
  test("fails two consecutive sentences that start alike, and the issue gives both", async () => {
    const verdict = await noRepeatedFirstWord.check("We help. We grow.");
    expect(verdict).toMatchObject({ condition: "no repeated first word", passed: false });
    expect(verdict.issues).toEqual([
      expect.objectContaining({
        condition: "no repeated first word",
        rule: noRepeatedFirstWord.rule,
        excerpt: "We help.\nWe grow.",
      }),
    ]);
  });

  test("fails them whatever the capitals of the word", async () => {
    const verdict = await noRepeatedFirstWord.check("We help. WE grow.");
    expect(verdict.passed).toBe(false);
  });

  test("passes the same word starting the first and third sentences", async () => {
    const verdict = await noRepeatedFirstWord.check("We help. You grow. We save time.");
    expect(verdict).toEqual({ condition: "no repeated first word", passed: true, issues: [] });
  });

  test("gives one issue for each pair that starts alike", async () => {
    const verdict = await noRepeatedFirstWord.check("We help. We grow. We save time.");
    expect(verdict.issues).toHaveLength(2);
  });
});
