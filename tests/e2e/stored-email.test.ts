import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { failureOf } from "../support/failure-of.ts";
import { RIVERLINE } from "./support/email-case.ts";
import { checkRunAndItsEmailAreStored } from "./support/stored-email.ts";

/**
 * The end-to-end cases' check of the database itself, held against rows this test plants in the
 * real Postgres: it passes for a run that stored what it printed, and names what is missing or
 * different otherwise.
 */

const EMAIL = "Hi Jane,\n\nRiverline Sportsbook's withdrawals queue on game days.\n\nRaphie";
const STANDARD_OUTPUT = `${EMAIL}\n`;
const INPUT_AS_RECORDED = {
  recipientName: RIVERLINE.recipient,
  companyName: RIVERLINE.company,
  companyDescription: RIVERLINE.description,
  tone: RIVERLINE.tone,
};

let url: string;

beforeAll(async () => {
  url = await createTestDatabase();
  const database = await Database.connect(url, failOnConnectionLost);
  await applyMigrations(database);
  await database.close();
});

interface PlantedRun {
  status?: string;
  failure?: string;
  input?: Record<string, unknown>;
}

async function runPlanted(planted: PlantedRun = {}): Promise<string> {
  const runKey = randomUUID();
  await runQuery(
    url,
    `insert into pipeline_runs (run_key, graph, status, input, started_at, failure)
     values ($1, 'email', $2, $3, now(), $4)`,
    [
      runKey,
      planted.status ?? "succeeded",
      JSON.stringify(planted.input ?? INPUT_AS_RECORDED),
      planted.failure ?? null,
    ],
  );
  return runKey;
}

async function emailPlanted(runKey: string, columns: Record<string, string> = {}): Promise<void> {
  const row = {
    recipient_name: RIVERLINE.recipient,
    company_name: RIVERLINE.company,
    tone: RIVERLINE.tone,
    company_description: RIVERLINE.description,
    body: EMAIL,
    ...columns,
  };
  await runQuery(
    url,
    `insert into emails (run_key, recipient_name, company_name, tone, company_description,
       hints_used, body, word_count, provider, model)
     values ($1, $2, $3, $4, $5, false, $6, 9, 'openai', 'gpt-5.5')`,
    [runKey, row.recipient_name, row.company_name, row.tone, row.company_description, row.body],
  );
}

async function failureOfTheCheck(runKey: string): Promise<string> {
  const printed = { runKey, inputs: RIVERLINE, standardOutput: STANDARD_OUTPUT };
  return String(await failureOf(checkRunAndItsEmailAreStored(url, printed)));
}

describe("the check that a run and its email are stored", () => {
  test("passes for a succeeded run holding the inputs, with one email row equal to what was printed", async () => {
    const runKey = await runPlanted();
    await emailPlanted(runKey);
    const printed = { runKey, inputs: RIVERLINE, standardOutput: STANDARD_OUTPUT };
    await expect(checkRunAndItsEmailAreStored(url, printed)).resolves.toBeUndefined();
  });

  test("fails when the run has no email row", async () => {
    const runKey = await runPlanted();
    expect(await failureOfTheCheck(runKey)).toContain("exactly one email row");
  });

  test("fails when the run has two email rows", async () => {
    const runKey = await runPlanted();
    await emailPlanted(runKey);
    await emailPlanted(runKey);
    expect(await failureOfTheCheck(runKey)).toContain("exactly one email row");
  });

  test("fails when the stored body is not what was printed, by so much as its last space", async () => {
    const runKey = await runPlanted();
    await emailPlanted(runKey, { body: `${EMAIL} ` });
    expect(await failureOfTheCheck(runKey)).toContain("the stored body");
  });

  test.for([
    ["recipient_name", "John Doe"],
    ["company_name", "Another Sportsbook"],
    ["tone", "warm"],
    ["company_description", "Another description"],
  ])("fails when the email row's %s is not the input", async ([column = "", value = ""]) => {
    const runKey = await runPlanted();
    await emailPlanted(runKey, { [column]: value });
    expect(await failureOfTheCheck(runKey)).toContain("the email row's inputs");
  });

  test("fails when no run is recorded under the key", async () => {
    expect(await failureOfTheCheck(randomUUID())).toContain("exactly one run row");
  });

  test("fails when the run is not marked succeeded", async () => {
    const runKey = await runPlanted({ status: "started" });
    await emailPlanted(runKey);
    expect(await failureOfTheCheck(runKey)).toContain("the run's status");
  });

  test("fails when the run holds a failure", async () => {
    const runKey = await runPlanted({ failure: "it broke" });
    await emailPlanted(runKey);
    expect(await failureOfTheCheck(runKey)).toContain("the run's failure");
  });

  test("fails when the run does not hold the four inputs", async () => {
    const runKey = await runPlanted({ input: { ...INPUT_AS_RECORDED, tone: "warm" } });
    await emailPlanted(runKey);
    expect(await failureOfTheCheck(runKey)).toContain("the run's input");
  });
});
