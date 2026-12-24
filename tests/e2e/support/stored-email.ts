import { expect } from "vitest";
import { runQuery } from "../../support/database.ts";
import type { EmailCaseInputs } from "./email-case.ts";

/**
 * What `write-email` must leave in the database, asserted from Postgres itself and never from a
 * recording: a recording made while nothing wrote the email row pinned its absence, and so
 * could not catch it (OPEN-47 in plans/90-open-questions.md).
 */

/** One run of `write-email` as the test saw it: its key, what it was given, what it printed. */
export interface PrintedEmailRun {
  runKey: string;
  inputs: EmailCaseInputs;
  /** Standard output whole: the email and the line end the program prints after it. */
  standardOutput: string;
}

type Row = Record<string, unknown>;

/**
 * The run is recorded as succeeded, with no failure, holding the four inputs; and it has exactly
 * one email row, whose body is the email printed, byte for byte, written from the same inputs.
 */
export async function checkRunAndItsEmailAreStored(
  databaseUrl: string,
  printed: PrintedEmailRun,
): Promise<void> {
  checkRunSucceededWithItsInputs(await runRowsOf(databaseUrl, printed.runKey), printed.inputs);
  checkOneEmailIsWhatWasPrinted(await emailRowsOf(databaseUrl, printed.runKey), printed);
}

function runRowsOf(databaseUrl: string, runKey: string): Promise<Row[]> {
  return runQuery(
    databaseUrl,
    "select status, failure, input from pipeline_runs where run_key = $1",
    [runKey],
  );
}

function emailRowsOf(databaseUrl: string, runKey: string): Promise<Row[]> {
  return runQuery(
    databaseUrl,
    `select recipient_name, company_name, tone, company_description, body
     from emails where run_key = $1`,
    [runKey],
  );
}

function checkRunSucceededWithItsInputs(runRows: Row[], inputs: EmailCaseInputs): void {
  expect(runRows, "exactly one run row is expected under the key").toHaveLength(1);
  const [run] = runRows;
  expect(run?.status, "the run's status").toBe("succeeded");
  expect(run?.failure, "the run's failure").toBeNull();
  expect(run?.input, "the run's input").toEqual({
    recipientName: inputs.recipient,
    companyName: inputs.company,
    companyDescription: inputs.description,
    tone: inputs.tone,
  });
}

function checkOneEmailIsWhatWasPrinted(emailRows: Row[], printed: PrintedEmailRun): void {
  expect(emailRows, "exactly one email row is expected for the run").toHaveLength(1);
  const [{ body, ...inputsOfTheRow } = {}] = emailRows;
  expect(`${String(body)}\n`, "the stored body, with the line end printed after it").toBe(
    printed.standardOutput,
  );
  expect(inputsOfTheRow, "the email row's inputs").toEqual({
    recipient_name: printed.inputs.recipient,
    company_name: printed.inputs.company,
    tone: printed.inputs.tone,
    company_description: printed.inputs.description,
  });
}
