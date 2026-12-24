import { describe, expect, test } from "vitest";
import { oneExclamationMark } from "../../../src/guards/conditions/one-exclamation-mark.ts";

describe("the rule of one exclamation mark at most", () => {
  test("passes a draft with none", async () => {
    const verdict = await oneExclamationMark.check("We help. You grow.");
    expect(verdict).toEqual({
      condition: "one exclamation mark at most",
      passed: true,
      issues: [],
    });
  });

  test("passes a draft with one", async () => {
    const verdict = await oneExclamationMark.check("We help! You grow.");
    expect(verdict.passed).toBe(true);
  });

  test("fails a draft with two, and the issue gives the sentences that hold them", async () => {
    const verdict = await oneExclamationMark.check("We help! You grow. Thanks!");
    expect(verdict).toMatchObject({ condition: "one exclamation mark at most", passed: false });
    expect(verdict.issues).toEqual([
      expect.objectContaining({
        condition: "one exclamation mark at most",
        rule: oneExclamationMark.rule,
        excerpt: "We help!\nThanks!",
      }),
    ]);
  });

  test("counts two marks in one sentence as two", async () => {
    const verdict = await oneExclamationMark.check("We help!! You grow.");
    expect(verdict.passed).toBe(false);
  });
});
