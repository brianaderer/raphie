import type { ConfidenceLines } from "../../config/config.ts";
import { HINTS_GIVEN, HintTreatment, treatmentOf } from "../confidence.ts";
import type { EmailState, HelperAnswer } from "../email-state.ts";
import { hintWordsOf } from "./hint-words.ts";
import { fillLayout, type LayoutValues } from "./layout.ts";
import { readPromptText } from "./prompt-texts.ts";

/**
 * The `company_info` segment: what the person typed, then what the helper's hints add under the
 * treatment its confidence earns (../confidence.ts), or that nothing else is known. A treatment
 * left with no hint to give is sent as nothing else known, rather than as a heading over nothing.
 */

const LAYOUT = readPromptText("company-info.layout.md");

export function companyInfoSegment(state: EmailState, lines: ConfidenceLines): string {
  const { recipientName, companyName, companyDescription } = state.inputs;
  return fillLayout(LAYOUT, {
    recipient_name: recipientName,
    company_name: companyName,
    company_description: companyDescription,
    ...hintsBlock(state.helper, lines),
  });
}

function hintsBlock(helper: HelperAnswer, lines: ConfidenceLines): LayoutValues {
  const nothingElseKnown = { [HintTreatment.NoHints]: true };
  if (helper.kind === "failed") return nothingElseKnown;
  const treatment = treatmentOf(helper.hints.confidence, lines);
  const words = hintWordsOf(helper.hints, HINTS_GIVEN[treatment]);
  if (Object.keys(words).length === 0) return nothingElseKnown;
  return { [treatment]: words };
}
