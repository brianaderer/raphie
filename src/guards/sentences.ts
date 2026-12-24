/**
 * The one definition of a sentence and a word that every condition shares, so no two conditions
 * can disagree about where a sentence ends (plans/12-guards.md, Data model).
 *
 * A sentence ends at a full stop, a question mark or an exclamation mark that a space, a new line
 * or the end of the email follows, and at every new line. Closing quotation marks and brackets
 * straight after the punctuation belong to the sentence they close. A word is a string broken by
 * spaces.
 */

/** Titles written before a name: the full stop after one does not end a sentence. */
export const KNOWN_PREFIXES: readonly string[] = [
  "Mr.",
  "Mrs.",
  "Ms.",
  "Dr.",
  "Prof.",
  "Sr.",
  "Jr.",
  "St.",
];

const FULL_STOP = ".";
// Each prefix as it is listed and as people also type it, without its full stop.
const PREFIXES_IN_LOWER_CASE = new Set(
  KNOWN_PREFIXES.map((prefix) => prefix.toLowerCase()).flatMap((prefix) => [
    prefix,
    prefix.replace(FULL_STOP, ""),
  ]),
);
const PUNCTUATION_THEN_SPACE = /[.?!]["'\u201d\u2019)\]]*(?=\s|$)/g;
const NEW_LINE = /\r?\n/;
const SPACES = /\s+/;
const PUNCTUATION_AROUND_A_WORD = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

export function sentencesOf(email: string): string[] {
  return email
    .split(NEW_LINE)
    .flatMap(sentencesOfLine)
    .filter((sentence) => sentence !== "");
}

export function wordsOf(sentence: string): string[] {
  return sentence.split(SPACES).filter((word) => word !== "");
}

/** Whether a word is a title written before a name, in any capitals, with its full stop or without. */
export function isKnownPrefix(word: string): boolean {
  return PREFIXES_IN_LOWER_CASE.has(word.toLowerCase());
}

/** The first word as two rules compare it: in lower case, without the punctuation around it. */
export function firstWordForComparisonOf(sentence: string): string {
  const firstWord = wordsOf(sentence)[0] ?? "";
  return firstWord.replace(PUNCTUATION_AROUND_A_WORD, "").toLowerCase();
}

function sentencesOfLine(line: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  for (const punctuation of line.matchAll(PUNCTUATION_THEN_SPACE)) {
    const end = punctuation.index + punctuation[0].length;
    if (endsInKnownPrefix(line.slice(start, end))) continue;
    sentences.push(line.slice(start, end).trim());
    start = end;
  }
  sentences.push(line.slice(start).trim());
  return sentences;
}

function endsInKnownPrefix(text: string): boolean {
  return isKnownPrefix(wordsOf(text).at(-1) ?? "");
}
