import { describe, expect, test } from "vitest";
import { noEmDash } from "../../../src/guards/conditions/no-em-dash.ts";

describe("the rule against em dashes", () => {
  test("fails a draft with an em dash, and the issue names the sentence it is in", async () => {
    const verdict = await noEmDash.check("We help. Support teams \u2014 like yours \u2014 grow.");
    expect(verdict).toMatchObject({ condition: "no em dash", passed: false });
    expect(verdict.issues).toEqual([
      expect.objectContaining({
        condition: "no em dash",
        rule: noEmDash.rule,
        excerpt: "Support teams \u2014 like yours \u2014 grow.",
      }),
    ]);
  });

  test("passes a hyphen and an en dash", async () => {
    const verdict = await noEmDash.check("A well-known team grew 2019\u20132024.");
    expect(verdict).toEqual({ condition: "no em dash", passed: true, issues: [] });
  });
});
