import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase } from "../support/database.ts";
import type { CliResult } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import {
  APEXPAY,
  APEXPAY_HINTS_UNSURE,
  checkEveryEmailHolds,
  draftRequestInputs,
  type EmailCaseInputs,
  hintLinesOf,
  RIVERLINE,
  RIVERLINE_HINTS_CONFIDENT,
  RIVERLINE_HINTS_UNSURE,
  STATUS_EVERY_HINT_GIVEN,
  STATUS_NO_HINT_GIVEN,
  STEADY_SETTINGS,
  writeEmailCommandLine,
} from "./support/email-case.ts";
import { type EndToEndCase, runEndToEndCase } from "./support/end-to-end-case.ts";
import { readEndToEndPath } from "./support/mode.ts";
import type { RecordedRequest } from "./support/recording.ts";
import { checkShownIsTheStoredEmail } from "./support/shown-email.ts";
import {
  checkRunAndItsEmailAreStored,
  checkRunFailedWithNoEmail,
  type HelperAnswerExpected,
  helperAttemptsStoredFor,
} from "./support/stored-email.ts";
import { runKeyPrinted, storedRunOf } from "./support/stored-run.ts";

const path = readEndToEndPath(process.env);

/** A case that writes an email: the stand-in's scenario, and what must follow from its answer. */
interface WrittenEmailCase {
  scenario: string;
  inputs: EmailCaseInputs;
  helper: HelperAnswerExpected;
  /** The line on standard error that says what was made of the helper's answer. */
  statusLine: string;
}

const CONFIDENT: WrittenEmailCase = {
  scenario: "high-confidence",
  inputs: RIVERLINE,
  helper: { hints: RIVERLINE_HINTS_CONFIDENT, used: true },
  statusLine: STATUS_EVERY_HINT_GIVEN,
};
const UNSURE: WrittenEmailCase = {
  scenario: "low-confidence",
  inputs: APEXPAY,
  helper: { hints: APEXPAY_HINTS_UNSURE, used: false },
  statusLine: STATUS_NO_HINT_GIVEN,
};
// The confident case's company, unchanged, so the two emails differ only by what the helper said.
const SAME_COMPANY_UNSURE: WrittenEmailCase = {
  ...CONFIDENT,
  scenario: UNSURE.scenario,
  helper: { hints: RIVERLINE_HINTS_UNSURE, used: false },
  statusLine: STATUS_NO_HINT_GIVEN,
};
// HELPER_MAX_ATTEMPTS in the steady settings: the unavailable helper is asked this many times.
const ATTEMPTS_ON_AN_UNAVAILABLE_HELPER = [
  { attempt: 1, status: 503 },
  { attempt: 2, status: 503 },
];

function firstResultOf(results: CliResult[]): CliResult {
  const [first] = results;
  if (first === undefined) throw new Error("A case runs at least one command.");
  return first;
}

function storedRunOfTheFirstCommand(results: CliResult[], environment: Record<string, string>) {
  return storedRunOf(environment.DATABASE_URL ?? "", runKeyPrinted(firstResultOf(results)));
}

/** `write-email`, then `show-email` for its run in a process of its own. */
function writtenEmailCase(name: string, written: WrittenEmailCase): EndToEndCase {
  return {
    name,
    commandLine: writeEmailCommandLine(written.scenario, written.inputs),
    followedBy: [(earlier) => ["show-email", runKeyPrinted(firstResultOf(earlier))]],
    checkLiveRun: (_shown, results) => checkEveryEmailHolds(firstResultOf(results), written.inputs),
    checkRequests: ([sentByTheRun = [], sentByTheViewer]) => {
      checkHintsReachedTheModelOnlyIfUsed(sentByTheRun, written);
      expect(sentByTheViewer, "the viewer asks no model").toEqual([]);
    },
    checkOnEveryPath: (results, environment) =>
      checkStoredAndShown(results, environment.DATABASE_URL ?? "", written),
    readStoredRun: storedRunOfTheFirstCommand,
  };
}

function checkHintsReachedTheModelOnlyIfUsed(sent: RecordedRequest[], written: WrittenEmailCase) {
  const hintLines = hintLinesOf(written.inputs, written.helper.hints);
  const inputs = draftRequestInputs(sent);
  expect(hintLines.length, "the stand-in's answer has hints to give").toBeGreaterThan(1);
  expect(inputs.length, "the model was asked for a draft").toBeGreaterThan(0);
  for (const input of inputs) {
    const linesSent = hintLines.filter((line) => input.includes(line));
    expect(linesSent, "the hint lines in the model's request").toEqual(
      written.helper.used ? hintLines : [],
    );
  }
}

/** From the database and the two commands themselves, whatever path ran them. */
async function checkStoredAndShown(
  [writing, showing]: CliResult[],
  databaseUrl: string,
  written: WrittenEmailCase,
): Promise<void> {
  if (writing === undefined || showing === undefined)
    throw new Error("The case runs two commands.");
  const run = {
    runKey: runKeyPrinted(writing),
    inputs: written.inputs,
    standardOutput: writing.stdout,
    helper: written.helper,
  };
  expect(writing.stderr.split("\n")).toContain(written.statusLine);
  await checkRunAndItsEmailAreStored(databaseUrl, run);
  expect(await helperAttemptsStoredFor(databaseUrl, run.runKey)).toEqual([
    { attempt: 1, status: 200 },
  ]);
  checkShownIsTheStoredEmail(showing, run);
}

/** What holds when the helper gives nothing after its retries: the failure is reported, and no email. */
async function checkNoEmailIsWritten(
  [result]: CliResult[],
  environment: Record<string, string>,
): Promise<void> {
  if (result === undefined) throw new Error("The case runs one command.");
  expect(result.exitCode, result.stderr).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr).toMatch(/^No email: the helper was unavailable/m);
  expect(result.stderr).toMatch(/^ {2}attempt \d: answered, unavailable \(503\)/m);
  expect(result.stderr).not.toMatch(/^(Draft |Hints: )/m);
  const databaseUrl = environment.DATABASE_URL ?? "";
  const runKey = runKeyPrinted(result);
  await checkRunFailedWithNoEmail(databaseUrl, runKey);
  expect(await helperAttemptsStoredFor(databaseUrl, runKey)).toEqual(
    ATTEMPTS_ON_AN_UNAVAILABLE_HELPER,
  );
}

function helperUnavailableCase(name: string): EndToEndCase {
  return {
    name,
    commandLine: writeEmailCommandLine("always-unavailable", RIVERLINE),
    checkLiveRun: () => {},
    checkRequests: ([sentByTheRun]) => {
      expect(sentByTheRun, "no model is asked once the helper has failed").toEqual([]);
    },
    checkOnEveryPath: checkNoEmailIsWritten,
    readStoredRun: storedRunOfTheFirstCommand,
  };
}

let databaseUrl: string;
let logFolder: string;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
});

beforeEach(() => {
  logFolder = createScratchFolder("e2e-email");
});

afterEach(() => {
  removeScratchFolder(logFolder);
});

// Each test's name is written out, and is the case's name, so `-t "<name>"` picks it out: the
// test runner reads names as they are written, before any code runs.
describe(`the email command, end to end, on the ${path.mode} path`, () => {
  test("write-email riverline direct high confidence", async ({ task }) => {
    await runCase(writtenEmailCase(task.name, CONFIDENT));
  });

  test("write-email apexpay warm low confidence", async ({ task }) => {
    await runCase(writtenEmailCase(task.name, UNSURE));
  });

  test("write-email riverline direct low confidence", async ({ task }) => {
    await runCase(writtenEmailCase(task.name, SAME_COMPANY_UNSURE));
  });

  test("write-email riverline direct helper unavailable", async ({ task }) => {
    await runCase(helperUnavailableCase(task.name));
  });
});

async function runCase(emailCase: EndToEndCase): Promise<void> {
  await runEndToEndCase(emailCase, path, {
    ...STEADY_SETTINGS,
    LOG_DIRECTORY: logFolder,
    DATABASE_URL: databaseUrl,
  });
}
