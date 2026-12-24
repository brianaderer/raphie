import { describe, expect, test } from "vitest";
import { bodyOfEmail, paragraphsOf } from "../../src/evals/paragraphs.ts";

describe("the paragraphs of a text", () => {
  test("are cut at each empty line, each one trimmed", () => {
    expect(paragraphsOf("One.\n\nTwo, still two\non a second line.\n\n Three. ")).toEqual([
      "One.",
      "Two, still two\non a second line.",
      "Three.",
    ]);
  });

  test("count a line holding only spaces as empty, and several empty lines as one cut", () => {
    expect(paragraphsOf("One.\n  \nTwo.\n\n\n\nThree.")).toEqual(["One.", "Two.", "Three."]);
  });

  test("of text with no empty line is the one paragraph", () => {
    expect(paragraphsOf("One.\nStill one.")).toEqual(["One.\nStill one."]);
  });
});

describe("the body of an email", () => {
  test("is the email without its greeting and its sign-off", () => {
    const email = "Hi Jane,\n\nFirst.\n\nSecond.\n\nThird?\n\nBest,\nRaphie";
    expect(bodyOfEmail(email)).toBe("First.\n\nSecond.\n\nThird?");
  });
});
