import { issueOf, verdictOf, type WholeEmailCondition } from "../condition.ts";
import { firstWordForComparisonOf, sentencesOf } from "../sentences.ts";

const BANNED_OPENERS = new Set(["furthermore", "additionally"]);

export const noBannedOpener: WholeEmailCondition = {
  name: "no banned opener",
  rule: '"Furthermore" or "Additionally" at the start of a sentence must never appear',
  async check(email) {
    const issues = sentencesOf(email)
      .filter((sentence) => BANNED_OPENERS.has(firstWordForComparisonOf(sentence)))
      .map((sentence) =>
        issueOf(noBannedOpener, sentence, "This sentence starts with a word that is banned there."),
      );
    return verdictOf(noBannedOpener, issues);
  },
};
