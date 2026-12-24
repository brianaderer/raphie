import { expect } from "vitest";
import { HintTreatment } from "../../../src/agent/confidence.ts";
import { EMAIL_CONDITIONS } from "../../../src/agent/email-graph.ts";
import { type CompanyHints, Tone } from "../../../src/agent/email-state.ts";
import { companyInfoSegment } from "../../../src/agent/prompt/company-info.ts";
import { salutationFrame } from "../../../src/agent/salutation.ts";
import { bodyOfEmail, paragraphsOf } from "../../../src/evals/paragraphs.ts";
import type { CliResult } from "../../support/run-cli.ts";
import type { RecordedRequest } from "./recording.ts";

/** What the email cases share: the brief's two examples, the command line, and what holds of every email. */

// The brief's two examples, word for word (docs/challenge-brief.md, Examples).
export const RIVERLINE = {
  recipient: "Jane Doe",
  company: "Riverline Sportsbook",
  description:
    "A sportsbook operator with high withdrawal volume, KYC questions, promo eligibility disputes, and periodic support spikes on big game days",
  tone: Tone.Direct,
};
export const APEXPAY = {
  recipient: "Jane Doe",
  company: "ApexPay Gaming",
  description:
    "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users",
  tone: Tone.Warm,
};
// What the helper's stand-in answers for the two companies (src/helper-stub/helper-stub.ts),
// written out here so a change to the stand-in's answers is seen by these cases.
const OPERATOR_HINTS = {
  vertical: "igaming",
  companyType: "operator",
  operatingRegions: ["US"],
  supportMotion: "high_volume",
  isCryptoRelated: false,
  kycAmlIntensity: "high",
};
/** The stand-in's answer for Riverline under its `high-confidence` scenario. */
export const RIVERLINE_HINTS_CONFIDENT = { ...OPERATOR_HINTS, confidence: 0.85 };
/** The stand-in's answer for Riverline under its `low-confidence` scenario. */
export const RIVERLINE_HINTS_UNSURE = { ...OPERATOR_HINTS, confidence: 0.15 };
/** The stand-in's answer for ApexPay under its `low-confidence` scenario. */
export const APEXPAY_HINTS_UNSURE = {
  ...OPERATOR_HINTS,
  companyType: "b2b_platform",
  supportMotion: "mixed",
  isCryptoRelated: true,
  confidence: 0.15,
};
/** The status lines that say what was made of the helper's answer (src/cli/email-status.ts). */
export const STATUS_EVERY_HINT_GIVEN = "Hints: confidence 0.85, so every hint is given as fact.";
export const STATUS_NO_HINT_GIVEN =
  "Hints: confidence 0.15, too little to go on, so the email is written from the description alone.";
const MODEL_PATH = "/responses";

// The introduction, the problems Raphie can solve, the call to action (plans/10-agent.md).
const PARAGRAPHS_IN_THE_BODY = 3;

export type EmailCaseInputs = typeof RIVERLINE;

// Slow alerts depend on how fast the real model answered, which a replay cannot repeat, so they
// are set beyond any answer; the helper's retries are cut short so the unavailable case is quick.
export const STEADY_SETTINGS = {
  OPENAI_SLOW_ALERT_MS: "600000",
  HELPER_SLOW_ALERT_MS: "600000",
  HELPER_MAX_ATTEMPTS: "2",
  HELPER_FIRST_BACKOFF_MS: "10",
};

/** `write-email` with the four inputs as options and the helper's stand-in by the program's flag. */
export function writeEmailCommandLine(scenario: string, inputs: EmailCaseInputs): string[] {
  return [
    "--helper-stub",
    scenario,
    "write-email",
    ...["--recipient", inputs.recipient, "--company", inputs.company],
    ...["--description", inputs.description, "--tone", inputs.tone],
  ];
}

/** What holds of every email, whatever words the model chose. */
export async function checkEveryEmailHolds(
  result: CliResult,
  inputs: EmailCaseInputs,
): Promise<void> {
  expect(result.exitCode, result.stderr).toBe(0);
  const frame = salutationFrame({ recipientName: inputs.recipient, tone: inputs.tone });
  const email = result.stdout.trimEnd();
  expect(email.startsWith(`${frame.opening}\n\n`), email).toBe(true);
  expect(email.endsWith(`\n\n${frame.closing}`), email).toBe(true);
  const body = bodyOfEmail(email);
  expect(paragraphsOf(body), body).toHaveLength(PARAGRAPHS_IN_THE_BODY);
  expect(body).toContain(inputs.company);
  const asTheGuardsRead = [frame.opening, body, frame.closing].join("\n");
  const verdicts = await Promise.all(
    EMAIL_CONDITIONS.map((each) => each.check(asTheGuardsRead, body)),
  );
  expect(verdicts.filter((verdict) => !verdict.passed)).toEqual([]);
  expect(result.stderr).not.toContain(body);
}

/**
 * The lines of the prompt that carry the helper's hints when every one is given as fact: the
 * company's details as the model is sent them with the hints, less the same details without.
 */
export function hintLinesOf(inputs: EmailCaseInputs, hints: CompanyHints): string[] {
  const detailsUnder = (treatment: HintTreatment) =>
    companyInfoSegment({ inputs: emailInputsOf(inputs), helper: { hints, treatment }, drafts: [] });
  const withoutHints = detailsUnder(HintTreatment.NoHints).split("\n");
  return detailsUnder(HintTreatment.KnownFacts)
    .split("\n")
    .filter((line) => line !== "" && !withoutHints.includes(line));
}

/** What the model was asked to write from, in each request for a draft, in order. */
export function draftRequestInputs(sent: RecordedRequest[]): string[] {
  return sent
    .filter((request) => request.path === MODEL_PATH)
    .map((request) => String((request.body as { input?: unknown }).input));
}

function emailInputsOf(inputs: EmailCaseInputs) {
  return {
    recipientName: inputs.recipient,
    companyName: inputs.company,
    companyDescription: inputs.description,
    tone: inputs.tone,
  };
}
