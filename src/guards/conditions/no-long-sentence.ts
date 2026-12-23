import { type Condition, issueOf, verdictOf } from "../condition.ts";
import { sentencesOf, wordsOf } from "../sentences.ts";

const MOST_WORDS_IN_A_SENTENCE = 30;

export const noLongSentence: Condition = {
  name: "no long sentence",
  rule: `No single sentence may exceed ${MOST_WORDS_IN_A_SENTENCE} words`,
  async check(email) {
    const issues = sentencesOf(email)
      .filter((sentence) => wordsOf(sentence).length > MOST_WORDS_IN_A_SENTENCE)
      .map((sentence) => {
        const explanation = `This sentence has ${wordsOf(sentence).length} words; the most allowed is ${MOST_WORDS_IN_A_SENTENCE}.`;
        return issueOf(noLongSentence, sentence, explanation);
      });
    return verdictOf(noLongSentence, issues);
  },
};
