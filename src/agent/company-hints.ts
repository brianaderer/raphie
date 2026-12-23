import { z } from "zod";

/**
 * The seven go-to-market hints the helper endpoint answers with, as a schema the model's answer
 * is checked against (plans/14-helper-mock.md, Data model). It holds no LangChain, so the helper
 * mock can name its errors without taking in the graph.
 */

const UNKNOWN = "unknown";
const COUNTRY_CODE = /^[A-Z]{2}$/;

export const companyHintsSchema = z.object({
  vertical: z.enum(["igaming", "other", UNKNOWN]),
  companyType: z.enum([
    "operator",
    "b2b_platform",
    "affiliate",
    "payments",
    "risk",
    "data",
    "compliance",
    UNKNOWN,
  ]),
  operatingRegions: z.array(z.string().regex(COUNTRY_CODE, "a two-letter ISO country code")),
  supportMotion: z.enum(["high_volume", "low_volume", "mixed", UNKNOWN]),
  isCryptoRelated: z.boolean(),
  kycAmlIntensity: z.enum(["low", "medium", "high", UNKNOWN]),
  confidence: z.number().min(0).max(1),
});

export type CompanyHints = z.infer<typeof companyHintsSchema>;

/** The model answered, and its answer was not the seven hints. The message says what did not fit. */
export class CompanyAnswerMisfitError extends Error {
  constructor(whatDidNotFit: string) {
    super(`The model's answer was not valid hints: ${whatDidNotFit}`);
    this.name = "CompanyAnswerMisfitError";
  }
}

/** The hints in the model's text, or a CompanyAnswerMisfitError naming what did not fit. */
export function hintsInAnswer(text: string): CompanyHints {
  const checked = companyHintsSchema.safeParse(parsedJson(text));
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
