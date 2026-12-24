import { expect } from "vitest";
import { runQuery } from "../../support/database.ts";
import type { EmailCaseInputs } from "./email-case.ts";

/**
 * What `write-email` must leave in the database, asserted from Postgres itself on every path and
 * never from a recording: a recording made while nothing wrote the email row pinned its absence,
 * and so could not catch it (plans/16-end-to-end-tests.md).
 */

/** What the helper answered, and whether the model was given any of it. */
export interface HelperAnswerExpected {
  /** The helper's whole answer, its confidence included. */
  hints: { confidence: number };
  used: boolean;
}

/** One run of `write-email` as the test saw it: its key, what it was given, what it printed. */
export interface PrintedEmailRun {
  runKey: string;
  inputs: EmailCaseInputs;
  /** Standard output whole: the email and the line end the program prints after it. */
  standardOutput: string;
  helper: HelperAnswerExpected;
}

type Row = Record<string, unknown>;

/**
 * The run is recorded as succeeded, with no failure, holding the four inputs; and it has exactly
 * one email row, whose body is the email printed, byte for byte, written from the same inputs,
 * with the helper's whole answer, whether it was used, and its confidence.
 */
export async function checkRunAndItsEmailAreStored(
  databaseUrl: string,
  printed: PrintedEmailRun,
): Promise<void> {
  const run = theOneRunOf(await runRowsOf(databaseUrl, printed.runKey));
  checkRunSucceededWithItsInputs(run, printed.inputs);
  checkOneEmailIsWhatWasPrinted(await emailRowsOf(databaseUrl, printed.runKey), printed);
}

/** The run is recorded as failed, with why, and no email row is stored for it. */
export async function checkRunFailedWithNoEmail(
  databaseUrl: string,
  runKey: string,
): Promise<void> {
  const run = theOneRunOf(await runRowsOf(databaseUrl, runKey));
  expect(run.status, "the run's status").toBe("failed");
  expect(run.failure, "the run's failure").toEqual(expect.any(String));
  expect(await emailRowsOf(databaseUrl, runKey), "no email row is expected").toEqual([]);
}

/**
 * The run's email rows, oldest first, are exactly what the commands that produced an email
 * printed, each given as its standard output: one row for each, and none besides.
 */
export async function checkEmailsStoredAre(
  databaseUrl: string,
  runKey: string,
  standardOutputs: string[],
): Promise<void> {
  const rows = await emailRowsOf(databaseUrl, runKey);
  const bodiesAsPrinted = rows.map((row) => `${String(row.body)}\n`);
  expect(bodiesAsPrinted, "the stored bodies, oldest first").toEqual(standardOutputs);
}

/** Each attempt on the helper stored under the run, in order: its number and its status. */
export function helperAttemptsStoredFor(databaseUrl: string, runKey: string): Promise<Row[]> {
  return runQuery(
    databaseUrl,
    `select attempt, status from api_responses
     where run_key = $1 and step = 'hints' and service = 'helper' order by id`,
    [runKey],
  );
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
    `select recipient_name, company_name, tone, company_description, hints, hints_used,
       hints_confidence, body
     from emails where run_key = $1 order by id`,
    [runKey],
  );
}

function theOneRunOf(runRows: Row[]): Row {
  expect(runRows, "exactly one run row is expected under the key").toHaveLength(1);
  return runRows[0] ?? {};
}

function checkRunSucceededWithItsInputs(run: Row, inputs: EmailCaseInputs): void {
  expect(run.status, "the run's status").toBe("succeeded");
  expect(run.failure, "the run's failure").toBeNull();
  expect(run.input, "the run's input").toEqual({
    recipientName: inputs.recipient,
    companyName: inputs.company,
    companyDescription: inputs.description,
    tone: inputs.tone,
  });
}

function checkOneEmailIsWhatWasPrinted(emailRows: Row[], printed: PrintedEmailRun): void {
  expect(emailRows, "exactly one email row is expected for the run").toHaveLength(1);
  const { body, hints, hints_used, hints_confidence, ...inputsOfTheRow } = emailRows[0] ?? {};
  expect(`${String(body)}\n`, "the stored body, with the line end printed after it").toBe(
    printed.standardOutput,
  );
  expect(inputsOfTheRow, "the email row's inputs").toEqual({
    recipient_name: printed.inputs.recipient,
    company_name: printed.inputs.company,
    tone: printed.inputs.tone,
    company_description: printed.inputs.description,
  });
  expect({ hints, hints_used, hints_confidence }, "the email row's hints").toEqual({
    hints: printed.helper.hints,
    hints_used: printed.helper.used,
    hints_confidence: printed.helper.hints.confidence,
  });
}
