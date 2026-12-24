import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { EMAIL_CONDITIONS } from "../../src/agent/email-graph.ts";
import { Tone } from "../../src/agent/email-state.ts";
import { salutationFrame } from "../../src/agent/salutation.ts";
import { bodyOfEmail, paragraphsOf } from "../../src/evals/paragraphs.ts";
import { createTestDatabase } from "../support/database.ts";
import type { CliResult } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import { type EndToEndCase, runEndToEndCase } from "./support/end-to-end-case.ts";
import { readEndToEndPath } from "./support/mode.ts";
import { runKeyPrinted, storedRunOf } from "./support/stored-run.ts";

const path = readEndToEndPath(process.env);

// The brief's two examples, word for word (docs/challenge-brief.md, Examples).
const RIVERLINE = {
  recipient: "Jane Doe",
  company: "Riverline Sportsbook",
  description:
    "A sportsbook operator with high withdrawal volume, KYC questions, promo eligibility disputes, and periodic support spikes on big game days",
  tone: Tone.Direct,
};
const APEXPAY = {
  recipient: "Jane Doe",
  company: "ApexPay Gaming",
  description:
    "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users",
  tone: Tone.Warm,
};
// The introduction, the problems Raphie can solve, the call to action (plans/10-agent.md).
const PARAGRAPHS_IN_THE_BODY = 3;

type EmailInputs = typeof RIVERLINE;

function writeEmailCase(name: string, scenario: string, inputs: EmailInputs): EndToEndCase {
  return {
    name,
    commandLine: [
      "--helper-stub",
      scenario,
      "write-email",
      ...["--recipient", inputs.recipient, "--company", inputs.company],
      ...["--description", inputs.description, "--tone", inputs.tone],
    ],
    checkLiveRun: (result) => checkEveryEmailHolds(result, inputs),
    readStoredRun: (result, environment) =>
      storedRunOf(environment.DATABASE_URL ?? "", runKeyPrinted(result)),
  };
}

/** What holds of every email, whatever words the model chose. */
async function checkEveryEmailHolds(result: CliResult, inputs: EmailInputs): Promise<void> {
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

/** What holds when the helper gives nothing after its retries: the failure is reported, and no email. */
function checkNoEmailIsWritten(result: CliResult): void {
  expect(result.exitCode, result.stderr).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr).toMatch(/^No email: the helper was unavailable/m);
  expect(result.stderr).toMatch(/^ {2}attempt \d: answered, unavailable \(503\)/m);
  expect(result.stderr).not.toMatch(/^Draft /m);
}

// Slow alerts depend on how fast the real model answered, which a replay cannot repeat, so they
// are set beyond any answer; the helper's retries are cut short so the unavailable case is quick.
const STEADY_SETTINGS = {
  OPENAI_SLOW_ALERT_MS: "600000",
  HELPER_SLOW_ALERT_MS: "600000",
  HELPER_MAX_ATTEMPTS: "2",
  HELPER_FIRST_BACKOFF_MS: "10",
};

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
