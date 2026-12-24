import type { Condition } from "../condition.ts";
import { noBannedOpener } from "./no-banned-opener.ts";
import { noEmDash } from "./no-em-dash.ts";
import { noFantastic } from "./no-fantastic.ts";
import { noLongSentence } from "./no-long-sentence.ts";
import { noRepeatedFirstWord } from "./no-repeated-first-word.ts";
import { oneExclamationMark } from "./one-exclamation-mark.ts";

/** The six rules the brief says to enforce (docs/challenge-brief.md, section 6), and no others. */
export const BRIEF_CONDITIONS: readonly Condition[] = [
  noEmDash,
  noBannedOpener,
  noFantastic,
  oneExclamationMark,
  noRepeatedFirstWord,
  noLongSentence,
];
