import { describe, expect, test } from "vitest";
import { wordsOf } from "../../src/text/words.ts";

describe("splitting a text into words", () => {
  test("breaks words at spaces, so a hyphenated word is one word", () => {
    expect(wordsOf("A well-known support team.")).toEqual(["A", "well-known", "support", "team."]);
  });

  test("ignores runs of spaces at the ends and between words", () => {
    expect(wordsOf("  two   words ")).toEqual(["two", "words"]);
  });

  test("breaks words at line ends too", () => {
    expect(wordsOf("one\n\ntwo\r\nthree")).toEqual(["one", "two", "three"]);
  });
});
