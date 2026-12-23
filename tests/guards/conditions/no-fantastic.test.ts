import { describe, expect, test } from "vitest";
import { noFantastic } from "../../../src/guards/conditions/no-fantastic.ts";

describe("the rule against the word fantastic", () => {
  test.each(["fantastic", "Fantastic", "FANTASTIC"])(
    "fails the word written %s, and the issue gives its sentence",
    async (word) => {
      const verdict = await noFantastic.check(`We help. Your team is ${word}!`);
      expect(verdict).toMatchObject({ condition: "no fantastic", passed: false });
      expect(verdict.issues).toEqual([
        expect.objectContaining({
          condition: "no fantastic",
          rule: noFantastic.rule,
          excerpt: `Your team is ${word}!`,
        }),
      ]);
    },
  );

  test("passes a longer word that only starts with it", async () => {
    const verdict = await noFantastic.check("Your team did fantastically.");
    expect(verdict.passed).toBe(true);
  });

  test("passes a draft without the word", async () => {
    const verdict = await noFantastic.check("Your team is excellent.");
    expect(verdict).toEqual({ condition: "no fantastic", passed: true, issues: [] });
  });
});
