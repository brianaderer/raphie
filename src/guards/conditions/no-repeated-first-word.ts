import type { GuardsIssue } from "../../events/events.ts";
import { issueOf, verdictOf, type WholeEmailCondition } from "../condition.ts";
import { firstWordForComparisonOf, sentencesOf } from "../sentences.ts";

export const noRepeatedFirstWord: WholeEmailCondition = {
  name: "no repeated first word",
  rule: "No two consecutive sentences may start with the same word",
  async check(email) {
    const sentences = sentencesOf(email);
    const issues = sentences.slice(1).flatMap((sentence, index) => {
      const previous = sentences[index] ?? "";
      return issuesOfPair(previous, sentence);
    });
    return verdictOf(noRepeatedFirstWord, issues);
  },
};

function issuesOfPair(previous: string, sentence: string): GuardsIssue[] {
  const word = firstWordForComparisonOf(sentence);
  if (word !== firstWordForComparisonOf(previous)) return [];
  const explanation = `These two consecutive sentences both start with the word "${word}".`;
  return [issueOf(noRepeatedFirstWord, `${previous}\n${sentence}`, explanation)];
}
