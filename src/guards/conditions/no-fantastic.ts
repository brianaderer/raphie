import { type Condition, issueOf, verdictOf } from "../condition.ts";
import { sentencesOf } from "../sentences.ts";

const FANTASTIC = /\bfantastic\b/i;

export const noFantastic: Condition = {
  name: "no fantastic",
  rule: 'The word "fantastic" must never appear',
  async check(email) {
    const issues = sentencesOf(email)
      .filter((sentence) => FANTASTIC.test(sentence))
      .map((sentence) =>
        issueOf(noFantastic, sentence, 'This sentence uses the word "fantastic".'),
      );
    return verdictOf(noFantastic, issues);
  },
};
