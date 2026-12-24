import { expect } from "vitest";
import { EMAIL_CONDITIONS } from "../../../src/agent/email-graph.ts";
import { Tone } from "../../../src/agent/email-state.ts";
import { salutationFrame } from "../../../src/agent/salutation.ts";
import { bodyOfEmail, paragraphsOf } from "../../../src/evals/paragraphs.ts";
import type { CliResult } from "../../support/run-cli.ts";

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
