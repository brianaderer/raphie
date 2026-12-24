import { describe, expect, test } from "vitest";
import { RIVERLINE } from "./support/email-case.ts";
import { checkShownIsTheStoredEmail } from "./support/shown-email.ts";

/**
 * The end-to-end cases' check of what `show-email` printed, held against output written here in
 * the two forms the viewer has (src/cli/show-email.ts): from the email's row, and, for a run
 * with no row, from what its graph saved.
 */

const RUN_KEY = "0b0e6a4e-3a53-4a8e-9a54-6d1c1a2b3c4d";
const EMAIL = "Hi Jane,\n\nRiverline Sportsbook's withdrawals queue on game days.\n\nBest,\nRaphie";
const HEADING = `Run: ${RUN_KEY}\nAsked: 2026-12-23T10:00:00.007Z\nState: succeeded\n`;
const FROM_THE_ROW =
  `${HEADING}To: ${RIVERLINE.recipient}, ${RIVERLINE.company}\nTone: ${RIVERLINE.tone}\n` +
  `Description: ${RIVERLINE.description}\n\n${EMAIL}`;
const FROM_WHAT_THE_GRAPH_SAVED = `${HEADING}Prompt: {"tone":"direct"}\n\n${EMAIL}`;

function check(stdout: string, more: { exitCode?: number; printed?: string } = {}): void {
  checkShownIsTheStoredEmail(
    { exitCode: more.exitCode ?? 0, stdout, stderr: "" },
    { runKey: RUN_KEY, inputs: RIVERLINE, standardOutput: more.printed ?? `${EMAIL}\n` },
  );
}

describe("the check of what show-email printed", () => {
  test("passes for the email read from its row: the inputs it was written from, then the email as it was printed", () => {
    expect(() => check(FROM_THE_ROW)).not.toThrow();
  });

  test("fails for the same email read from what the graph saved, which a run with no row is shown as", () => {
    expect(() => check(FROM_WHAT_THE_GRAPH_SAVED)).toThrow(/as the viewer shows an email's row/);
  });

  test("fails when the email shown is not the one printed, by so much as its last space", () => {
    expect(() => check(FROM_THE_ROW, { printed: `${EMAIL} \n` })).toThrow(/the email shown/);
  });

  test("fails when the viewer did not exit 0", () => {
    expect(() => check(FROM_THE_ROW, { exitCode: 1 })).toThrow(/show-email's exit code/);
  });

  test("fails when another run was shown", () => {
    const anotherRun = FROM_THE_ROW.replace(RUN_KEY, "another-run");
    expect(() => check(anotherRun)).toThrow(/as the viewer shows an email's row/);
  });
});
