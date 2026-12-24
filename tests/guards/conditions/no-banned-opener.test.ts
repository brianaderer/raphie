import { describe, expect, test } from "vitest";
import { noBannedOpener } from "../../../src/guards/conditions/no-banned-opener.ts";

describe("the rule against opening a sentence with Furthermore or Additionally", () => {
  test.each(["Furthermore", "Additionally", "FURTHERMORE", "additionally"])(
    "fails a sentence that starts with %s, and the issue gives the sentence",
    async (opener) => {
      const verdict = await noBannedOpener.check(`We help. ${opener}, we save time.`);
      expect(verdict).toMatchObject({ condition: "no banned opener", passed: false });
      expect(verdict.issues).toEqual([
        expect.objectContaining({
          condition: "no banned opener",
          rule: noBannedOpener.rule,
          excerpt: `${opener}, we save time.`,
        }),
      ]);
    },
  );

  test("passes either word inside a sentence", async () => {
    const verdict = await noBannedOpener.check(
      "We help, and furthermore we additionally save time.",
    );
    expect(verdict).toEqual({ condition: "no banned opener", passed: true, issues: [] });
  });

  test("counts the first sentence of the draft as a start", async () => {
    const verdict = await noBannedOpener.check("Furthermore we help.");
    expect(verdict.passed).toBe(false);
  });

  test("counts the first sentence of a paragraph as a start", async () => {
    const verdict = await noBannedOpener.check("We help.\n\nAdditionally we save time.");
    expect(verdict.issues.map((issue) => issue.excerpt)).toEqual(["Additionally we save time."]);
  });
});
