import { expect } from "vitest";
import type { CliResult } from "../../support/run-cli.ts";
import type { EmailCaseInputs } from "./email-case.ts";

/**
 * What `show-email <run key>` must print for a run that stored its email: the email's row. The
 * viewer shows a run with no row from what its graph saved instead, under a `Prompt:` line and
 * with the same email below it, so the lines above the email are what tell the two apart
 * (src/cli/show-email.ts).
 */

/** The run that was shown: its key, what it was given, and what `write-email` printed for it. */
export interface EmailRunShown {
  runKey: string;
  inputs: EmailCaseInputs;
  /** Standard output of the command that wrote the email: the email and one line end. */
  standardOutput: string;
}

const END_OF_THE_HEADING = "\n\n";

/**
 * The viewer exited 0, printed the run with the four inputs as an email's row is shown, and
 * below them the email exactly as it was printed when it was written, with nothing after it.
 */
export function checkShownIsTheStoredEmail(shown: CliResult, run: EmailRunShown): void {
  expect(shown.exitCode, `show-email's exit code\n${shown.stderr}`).toBe(0);
  const endOfTheHeading = shown.stdout.indexOf(END_OF_THE_HEADING);
  const heading = shown.stdout.slice(0, endOfTheHeading).split("\n");
  const emailShown = shown.stdout.slice(endOfTheHeading + END_OF_THE_HEADING.length);
  expect(heading, "the lines above the email, as the viewer shows an email's row").toEqual([
    `Run: ${run.runKey}`,
    expect.stringMatching(/^Asked: \S+$/),
    "State: succeeded",
    `To: ${run.inputs.recipient}, ${run.inputs.company}`,
    `Tone: ${run.inputs.tone}`,
    `Description: ${run.inputs.description}`,
  ]);
  expect(`${emailShown}\n`, "the email shown, with the line end printed when it was written").toBe(
    run.standardOutput,
  );
}
