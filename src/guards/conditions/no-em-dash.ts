import { issueOf, verdictOf, type WholeEmailCondition } from "../condition.ts";
import { sentencesOf } from "../sentences.ts";

const EM_DASH = "\u2014";

export const noEmDash: WholeEmailCondition = {
  name: "no em dash",
  rule: "Em dashes (\u2014) must never appear",
  async check(email) {
    const issues = sentencesOf(email)
      .filter((sentence) => sentence.includes(EM_DASH))
      .map((sentence) => issueOf(noEmDash, sentence, "This sentence holds an em dash."));
    return verdictOf(noEmDash, issues);
  },
};
