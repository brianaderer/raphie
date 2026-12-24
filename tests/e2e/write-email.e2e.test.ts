import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase } from "../support/database.ts";
import type { CliResult } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import {
  APEXPAY,
  checkEveryEmailHolds,
  type EmailCaseInputs,
  RIVERLINE,
  STEADY_SETTINGS,
  writeEmailCommandLine,
} from "./support/email-case.ts";
import { type EndToEndCase, runEndToEndCase } from "./support/end-to-end-case.ts";
import { readEndToEndPath } from "./support/mode.ts";
import { runKeyPrinted, storedRunOf } from "./support/stored-run.ts";

const path = readEndToEndPath(process.env);

function writeEmailCase(name: string, scenario: string, inputs: EmailCaseInputs): EndToEndCase {
  return {
    name,
    commandLine: writeEmailCommandLine(scenario, inputs),
    checkLiveRun: (result) => checkEveryEmailHolds(result, inputs),
    readStoredRun: (result, environment) =>
      storedRunOf(environment.DATABASE_URL ?? "", runKeyPrinted(result)),
  };
}

/** What holds when the helper gives nothing after its retries: the failure is reported, and no email. */
function checkNoEmailIsWritten(result: CliResult): void {
  expect(result.exitCode, result.stderr).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr).toMatch(/^No email: the helper was unavailable/m);
  expect(result.stderr).toMatch(/^ {2}attempt \d: answered, unavailable \(503\)/m);
  expect(result.stderr).not.toMatch(/^Draft /m);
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
    await runCase(writeEmailCase(task.name, "high-confidence", RIVERLINE));
  });

  test("write-email apexpay warm low confidence", async ({ task }) => {
    await runCase(writeEmailCase(task.name, "low-confidence", APEXPAY));
  });

  test("write-email riverline direct helper unavailable", async ({ task }) => {
    const emailCase = writeEmailCase(task.name, "always-unavailable", RIVERLINE);
    await runCase({ ...emailCase, checkLiveRun: checkNoEmailIsWritten });
  });
});

async function runCase(emailCase: EndToEndCase): Promise<void> {
  await runEndToEndCase(emailCase, path, {
    ...STEADY_SETTINGS,
    LOG_DIRECTORY: logFolder,
    DATABASE_URL: databaseUrl,
  });
}
