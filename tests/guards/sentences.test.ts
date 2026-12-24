import { describe, expect, test } from "vitest";
import {
  firstWordForComparisonOf,
  isKnownPrefix,
  KNOWN_PREFIXES,
  sentencesOf,
  wordsOf,
} from "../../src/guards/sentences.ts";

describe("splitting an email into sentences", () => {
  test.each([
    ["a full stop", "We help. You grow."],
    ["a question mark", "We help? You grow."],
    ["an exclamation mark", "We help! You grow."],
  ])("%s ends a sentence", (_punctuation, email) => {
    expect(sentencesOf(email)).toHaveLength(2);
  });

  test.each([
    [
      "a straight quotation mark",
      'She said "we help." Then we met.',
      ['She said "we help."', "Then we met."],
    ],
    [
      "a curly quotation mark",
      "She said \u201cwe help.\u201d Then we met.",
      ["She said \u201cwe help.\u201d", "Then we met."],
    ],
    ["a bracket", "We help (a lot.) Then we met.", ["We help (a lot.)", "Then we met."]],
  ])("ends a sentence when %s closes after the punctuation", (_closer, email, sentences) => {
    expect(sentencesOf(email)).toEqual(sentences);
  });

  test("keeps the punctuation that ends a sentence inside it", () => {
    expect(sentencesOf("We help. You grow?")).toEqual(["We help.", "You grow?"]);
  });

  test("ends a sentence at a new line: a greeting line and the line after it are two", () => {
    expect(sentencesOf("Hi Jane,\nWe help support teams")).toEqual([
      "Hi Jane,",
      "We help support teams",
    ]);
  });

  test("does not count an empty line as a sentence", () => {
    expect(sentencesOf("Hi Jane,\n\n  \nWe help.")).toEqual(["Hi Jane,", "We help."]);
  });

  test.each(
    KNOWN_PREFIXES.flatMap((prefix) => [prefix, prefix.toUpperCase(), prefix.toLowerCase()]),
  )("does not end a sentence at the full stop after the prefix %s", (prefix) => {
    expect(sentencesOf(`We wrote to ${prefix} Smith today. She answered.`)).toEqual([
      `We wrote to ${prefix} Smith today.`,
      "She answered.",
    ]);
  });

  test("ends a sentence at a question mark after a title typed without its full stop", () => {
    expect(sentencesOf("Did you see the Dr? She answered.")).toEqual([
      "Did you see the Dr?",
      "She answered.",
    ]);
  });

  test("holds exactly the prefixes that were decided", () => {
    expect(KNOWN_PREFIXES).toEqual(["Mr.", "Mrs.", "Ms.", "Dr.", "Prof.", "Sr.", "Jr.", "St."]);
  });

  test.each(["Inc.", "e.g."])(
    "ends a sentence at the full stop after %s, which is not a prefix",
    (abbreviation) => {
      expect(sentencesOf(`We work with Acme ${abbreviation} Every week.`)).toEqual([
        `We work with Acme ${abbreviation}`,
        "Every week.",
      ]);
    },
  );

  test("does not end a sentence at a full stop inside a number", () => {
    expect(sentencesOf("Tickets fell 3.5 times faster. Costs fell.")).toEqual([
      "Tickets fell 3.5 times faster.",
      "Costs fell.",
    ]);
  });

  test("keeps text after the last punctuation as a sentence of its own", () => {
    expect(sentencesOf("We help. Best")).toEqual(["We help.", "Best"]);
  });

  test("finds no sentence in an email that is only space", () => {
    expect(sentencesOf(" \n\n ")).toEqual([]);
  });
});

describe("splitting a sentence into words", () => {
  test("breaks words at spaces, so a hyphenated word is one word", () => {
    expect(wordsOf("A well-known support team.")).toEqual(["A", "well-known", "support", "team."]);
  });

  test("ignores runs of spaces at the ends and between words", () => {
    expect(wordsOf("  two   words ")).toEqual(["two", "words"]);
  });
});

describe("the first word of a sentence, as the rules compare it", () => {
  test("is the same whatever its capitals", () => {
    expect(firstWordForComparisonOf("FURTHERMORE we help.")).toBe("furthermore");
  });

  test("leaves out the punctuation around it", () => {
    expect(firstWordForComparisonOf('"Furthermore," we help.')).toBe("furthermore");
  });

  test("keeps a hyphenated word whole", () => {
    expect(firstWordForComparisonOf("Well-known teams help.")).toBe("well-known");
  });
});

describe("telling a title written before a name", () => {
  test.each(
    KNOWN_PREFIXES.flatMap((prefix) => [prefix, prefix.toUpperCase(), prefix.toLowerCase()]),
  )("knows %s, whatever its capitals", (prefix) => {
    expect(isKnownPrefix(prefix)).toBe(true);
  });

  test.each(KNOWN_PREFIXES.map((prefix) => prefix.slice(0, -1)))(
    "knows %s, typed without its full stop",
    (prefix) => {
      expect(isKnownPrefix(prefix)).toBe(true);
      expect(isKnownPrefix(prefix.toUpperCase())).toBe(true);
    },
  );

  test.each(["Sarah", "Inc.", "Sir", "Major", "Drew", "Missy", "Dr..", "Dr?", "D", ""])(
    'does not take "%s" for one',
    (word) => {
      expect(isKnownPrefix(word)).toBe(false);
    },
  );
});
