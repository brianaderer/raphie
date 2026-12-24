import { z } from "zod";
import { CompanyAnswerMisfitError } from "../helper-mock/company-answer-misfit.ts";

/**
 * The six facts about a company that the helper mock's model is asked for, as a schema its
 * answer is checked against (plans/14-helper-mock.md, Data model). The seventh field of the
 * helper's hints, the confidence, is not the model's: the mock draws it.
 */

const COUNTRY_CODE = /^[A-Z]{2}$/;
const FEWEST_REGIONS = 1;

// Strict, so an answer that carries a field of its own, such as a confidence, does not fit.
export const companyFactsSchema = z.strictObject({
  vertical: z.enum(["igaming", "other"]),
  companyType: z.enum([
    "operator",
    "b2b_platform",
    "affiliate",
    "payments",
    "risk",
    "data",
    "compliance",
  ]),
  operatingRegions: z
    .array(z.string().regex(COUNTRY_CODE, "a two-letter ISO country code"))
    .min(FEWEST_REGIONS),
  supportMotion: z.enum(["high_volume", "low_volume", "mixed"]),
  isCryptoRelated: z.boolean(),
  kycAmlIntensity: z.enum(["low", "medium", "high"]),
});

export type CompanyFacts = z.infer<typeof companyFactsSchema>;

/** The facts in the model's text, or a CompanyAnswerMisfitError naming what did not fit. */
export function factsInAnswer(text: string): CompanyFacts {
  const checked = companyFactsSchema.safeParse(parsedJson(text));
  if (!checked.success) throw new CompanyAnswerMisfitError(z.prettifyError(checked.error));
  return checked.data;
}

function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new CompanyAnswerMisfitError(`the text is not JSON (${String(error)})`);
  }
}
