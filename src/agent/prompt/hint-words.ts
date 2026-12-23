import type { HintName } from "../confidence.ts";
import type { CompanyHints } from "../email-state.ts";

/**
 * The helper's hints as the model reads them: plain words, not the helper's codes
 * (src/agent/prompts/company-info.layout.md). A code is written with spaces for its
 * underscores, unless it is one whose plain form is spelt otherwise; a true-or-false hint is yes
 * or no; a list is its items joined by commas. A hint the helper did not return, returned as
 * unknown, or returned as an empty list is left out, so its line is not sent.
 */

const UNKNOWN_CODE = "unknown";
const LIST_SEPARATOR = ", ";
const SPELT_OTHERWISE: Record<string, string> = {
  igaming: "iGaming",
  b2b_platform: "B2B platform",
};

/** Each hint's name in the layout. */
const LAYOUT_NAMES: Record<HintName, string> = {
  vertical: "vertical",
  companyType: "company_type",
  operatingRegions: "operating_regions",
  supportMotion: "support_motion",
  isCryptoRelated: "is_crypto_related",
  kycAmlIntensity: "kyc_aml_intensity",
};

/** The named hints that say something, in plain words, under their layout names. */
export function hintWordsOf(
  hints: CompanyHints,
  names: readonly HintName[],
): Record<string, string> {
  const words = names.map((name) => [LAYOUT_NAMES[name], plainWordsOf(hints[name])] as const);
  return Object.fromEntries(words.filter(([, value]) => value !== ""));
}

function plainWordsOf(hint: string | string[] | boolean | undefined): string {
  if (hint === undefined) return "";
  if (typeof hint === "boolean") return hint ? "yes" : "no";
  if (Array.isArray(hint)) return hint.map(wordsForCode).filter(Boolean).join(LIST_SEPARATOR);
  return wordsForCode(hint);
}

function wordsForCode(code: string): string {
  if (code === UNKNOWN_CODE) return "";
  return SPELT_OTHERWISE[code] ?? code.replaceAll("_", " ");
}
