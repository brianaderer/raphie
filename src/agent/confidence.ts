import type { ConfidenceLines } from "../config/config.ts";
import type { CompanyHints } from "./email-state.ts";

/**
 * How the helper's confidence is handled (README.md, "How the tool handles confidence";
 * plans/10-agent.md). Kept in step with that section.
 *
 * The program decides, not the model. The confidence is turned into one of three treatments
 * here, before the prompt is built, and the model is never shown the number: it is told in
 * words how far it can trust what it is given, so the same confidence always gets the same
 * treatment.
 *
 * Why three. The brief gives two anchors, 0.85 and 0.15, and says they must not be treated
 * alike. Its two example emails show two ways of speaking about a company: the first states
 * specifics as known, the second speaks from outside. The top treatment follows the first, the
 * middle one the second, and the bottom one is for an answer the helper itself says it knows
 * little about, where the prompt's fixed background on Raphie fills the gap.
 *
 * Why the specific hints need more confidence than the broad ones. The industry and the kind of
 * company are broad: slightly off, the email is still roughly right. The regions, the kind of
 * support demand, cryptocurrency and the weight of identity checks are specific claims, and a
 * wrong one marks a cold email as careless, so they are given only at the top.
 *
 * Where the lines sit. 0.7 and 0.4 by default, set by HELPER_CONFIDENCE_HIGH and
 * HELPER_CONFIDENCE_LOW (src/config/config.ts). A judgement, not a measurement: the brief gives
 * only the two anchors, and the real helper answered nothing but errors while this was built. A
 * confidence exactly on a line gets the treatment above it. One that is missing, not a number,
 * below 0 or above 1 says nothing the program can trust, and gets the lowest.
 */

/** Each treatment's value is the name of its block in src/agent/prompts/company-info.layout.md. */
export enum HintTreatment {
  KnownFacts = "known_facts",
  LikelyKind = "likely_kind",
  NoHints = "no_hints",
}

export type HintName = Exclude<keyof CompanyHints, "confidence">;

const BROAD_HINTS: readonly HintName[] = ["vertical", "companyType"];
const ALL_HINTS: readonly HintName[] = [
  ...BROAD_HINTS,
  "operatingRegions",
  "supportMotion",
  "isCryptoRelated",
  "kycAmlIntensity",
];

/** Which of the helper's hints the model is given under each treatment. */
export const HINTS_GIVEN: Record<HintTreatment, readonly HintName[]> = {
  [HintTreatment.KnownFacts]: ALL_HINTS,
  [HintTreatment.LikelyKind]: BROAD_HINTS,
  [HintTreatment.NoHints]: [],
};

const LOWEST_CONFIDENCE = 0;
const HIGHEST_CONFIDENCE = 1;

export function treatmentOf(confidence: number | undefined, lines: ConfidenceLines): HintTreatment {
  if (!isConfidence(confidence)) return HintTreatment.NoHints;
  if (confidence >= lines.high) return HintTreatment.KnownFacts;
  if (confidence >= lines.low) return HintTreatment.LikelyKind;
  return HintTreatment.NoHints;
}

function isConfidence(value: number | undefined): value is number {
  return typeof value === "number" && value >= LOWEST_CONFIDENCE && value <= HIGHEST_CONFIDENCE;
}
