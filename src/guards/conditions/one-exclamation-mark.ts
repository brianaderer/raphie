import { issueOf, verdictOf, type WholeEmailCondition } from "../condition.ts";
import { sentencesOf } from "../sentences.ts";

const MOST_EXCLAMATION_MARKS = 1;
const EXCLAMATION_MARK = "!";

export const oneExclamationMark: WholeEmailCondition = {
  name: "one exclamation mark at most",
  rule: "No more than one exclamation mark in the entire email",
  async check(email) {
    const count = exclamationMarksIn(email);
    if (count <= MOST_EXCLAMATION_MARKS) return verdictOf(oneExclamationMark, []);
    const holding = sentencesOf(email).filter((sentence) => sentence.includes(EXCLAMATION_MARK));
    const explanation = `The email has ${count} exclamation marks; the most allowed is ${MOST_EXCLAMATION_MARKS}.`;
    return verdictOf(oneExclamationMark, [
      issueOf(oneExclamationMark, holding.join("\n"), explanation),
    ]);
  },
};

function exclamationMarksIn(email: string): number {
  return email.split(EXCLAMATION_MARK).length - 1;
}
