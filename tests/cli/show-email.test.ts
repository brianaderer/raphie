import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import {
  createTestDatabase,
  failOnConnectionLost,
  runQuery,
  tableNamesIn,
} from "../support/database.ts";
import { LocalServer, replyWith, replyWithEvents } from "../support/local-server.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

/**
 * The email viewer (plans/13-email-viewer.md), run as a person runs it. Emails are written into
 * the table directly, so each test decides what it holds; hello runs are made by test-model against a
 * local stand-in for the model. The viewer itself is given no model at all.
 */

const KEY = "test-key-that-must-not-be-shown";
const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
const AWKWARD_BODY = "  Hi Jane,\r\n\nThe café's queue — gone.\n\nRaphie  \n";
const QUESTION = /Which one\? \(1-\d+\)/g;

let databaseUrl: string;
let logFolder: string;
let model: LocalServer;

beforeEach(async () => {
  databaseUrl = await createTestDatabase();
  const database = await Database.connect(databaseUrl, failOnConnectionLost);
  await applyMigrations(database);
  await database.close();
  logFolder = createScratchFolder("show-email");
  model = await LocalServer.answering(HELLO);
});

afterEach(async () => {
  await model.close();
  removeScratchFolder(logFolder);
});

function showEmail(commandArguments: string[] = [], typedInput = ""): Promise<CliResult> {
  // The model is within reach, with a key, so a call to it would be seen.
  const environment = {
    LOG_DIRECTORY: logFolder,
    DATABASE_URL: databaseUrl,
    OPENAI_API_KEY: KEY,
    OPENAI_BASE_URL: model.url,
  };
  return runCli(["show-email", ...commandArguments], { environment, typedInput });
}

async function testModelRun(prompt: string, answer = HELLO): Promise<string> {
  const server = await LocalServer.answering(answer);
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: KEY,
    OPENAI_BASE_URL: server.url,
    OPENAI_FIRST_BACKOFF_MS: "5",
    DATABASE_URL: databaseUrl,
  };
  const result = await runCli(["test-model", prompt], { environment });
  await server.close();
  const runKey = /^Run: (\S+)$/m.exec(result.stdout)?.[1];
  if (runKey === undefined) throw new Error(`no run key in:\n${result.stdout}${result.stderr}`);
  return runKey;
}

/** A run that wrote an email, as the email command will record one: started, ended, its row. */
async function emailRun(body: string, startedAt: string, recipient = "Jane"): Promise<string> {
  const runKey = randomUUID();
  await runQuery(
    databaseUrl,
    `insert into pipeline_runs (run_key, status, input, started_at, finished_at)
     values ($1, 'succeeded', $2, $3, $3)`,
    [runKey, JSON.stringify({ recipient }), startedAt],
  );
  await runQuery(
    databaseUrl,
    `insert into emails (run_key, recipient_name, company_name, tone, company_description,
       hints_used, body, word_count, provider, model)
     values ($1, $2, 'Acme', 'warm', 'A bakery with a long phone queue.', false, $3, 7, 'openai', 'gpt-5.5')`,
    [runKey, recipient, body],
  );
  return runKey;
}

async function everyRowOfTheDatabase(): Promise<string> {
  const tables = await tableNamesIn(databaseUrl);
  const rows = await Promise.all(
    tables.map((table) => runQuery(databaseUrl, `select * from "${table}"`)),
  );
  return JSON.stringify(rows);
}

describe("show-email, choosing from the list", () => {
  test("lists both recorded prompts, and picking the second prints its body and not the first's", async () => {
    await emailRun("The newer email.", "2026-12-23T10:00:00.002Z", "Newer");
    await emailRun("The older email.", "2026-12-23T10:00:00.001Z", "Older");
    const result = await showEmail([], "2\n");
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toMatch(
      /1\. 2026-12-23T10:00:00\.002Z.*\n.*2\. 2026-12-23T10:00:00\.001Z/,
    );
    expect(result.stdout).toContain("The older email.");
    expect(result.stdout).not.toContain("The newer email.");
  });

  test("an answer that is not on the list says what was expected and asks again", async () => {
    await emailRun("The only email.", "2026-12-23T10:00:00.001Z");
    const result = await showEmail([], "7\nthe first\n\n1\n");
    expect(result.exitCode).toBe(0);
    expect(result.stderr.match(QUESTION)).toHaveLength(4);
    expect(result.stdout).toContain("a number from 1 to 1");
    expect(result.stdout).toContain("The only email.");
  });

  test("when the input ends before an answer, exits 0 having shown nothing", async () => {
    await emailRun("The only email.", "2026-12-23T10:00:00.001Z");
    const result = await showEmail([], "");
    expect(result.exitCode).toBe(0);
    expect(result.stdout).not.toContain("The only email.");
  });

  test("with nothing recorded, says there is nothing to show and exits 0", async () => {
    const result = await showEmail();
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Nothing has been recorded yet");
    expect(result.stderr).not.toMatch(QUESTION);
  });
});

describe("show-email <run key>", () => {
  test("prints the body exactly as stored, last, with nothing asked", async () => {
    const runKey = await emailRun(AWKWARD_BODY, "2026-12-23T10:00:00.001Z");
    const result = await showEmail([runKey]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout.endsWith(`\n\n${AWKWARD_BODY}`)).toBe(true);
    expect(result.stderr).not.toMatch(QUESTION);
  });

  test("shows the brief's answers the email was written from", async () => {
    const runKey = await emailRun("Body.", "2026-12-23T10:00:00.001Z");
    const result = await showEmail([runKey]);
    expect(result.stdout).toContain("To: Jane, Acme");
    expect(result.stdout).toContain("Tone: warm");
    expect(result.stdout).toContain("Description: A bakery with a long phone queue.");
  });

  test("of a key no run has, exits 2 naming it", async () => {
    const unknown = randomUUID();
    const result = await showEmail([unknown]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(unknown);
  });

  test("of a failed run, lists the step and the reason and exits 1", async () => {
    const runKey = await testModelRun("Say hello to Jane.", UNAVAILABLE);
    const result = await showEmail([runKey]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("failed at the step hello");
    expect(result.stderr).toContain("No usable answer");
  });

  test("of a run that has not finished, says so and how to resume it, and exits 1", async () => {
    const runKey = randomUUID();
    await runQuery(
      databaseUrl,
      "insert into pipeline_runs (run_key, status, input, started_at) values ($1, 'started', '{}', now())",
      [runKey],
    );
    const result = await showEmail([runKey]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("has not finished");
    expect(result.stderr).toContain(`list-checkpoints ${runKey}`);
    expect(result.stderr).toContain(`resume ${runKey}\n`);
    expect(result.stderr).toContain(`resume ${runKey} --from`);
  });

  test("refuses an option it does not have, with exit 2", async () => {
    const result = await showEmail(["--bogus"]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--bogus");
  });

  test("with a database nothing answers at, says so and exits 1", async () => {
    const result = await runCli(["show-email"], {
      environment: { LOG_DIRECTORY: logFolder, DATABASE_URL: "postgres://someone@127.0.0.1:9/x" },
    });
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("could not be reached");
  });
});

describe("show-email, for test-model's hello runs", () => {
  test("lists each run's prompt and shows the chosen one's answer", async () => {
    await testModelRun("Say hello to Jane.");
    await testModelRun("Say hello to Ravi.");
    const result = await showEmail([], "2\n");
    expect(result.stdout).toMatch(/1\. .*succeeded.*Say hello to Ravi\./);
    expect(result.stdout).toMatch(/2\. .*succeeded.*Say hello to Jane\./);
    expect(result.stdout).toContain("Prompt: Say hello to Jane.");
    expect(result.stdout.endsWith("\n\nHello Jane.")).toBe(true);
  });
});

describe("show-email, when a saved answer holds a secret", () => {
  test("shows the answer with the key replaced by its length", async () => {
    const repeatsTheKey = replyWithEvents(eventsOfAnAnswer("m", ["Your key is ", KEY, "."]));
    const runKey = await testModelRun("what is my key?", repeatsTheKey);

    const result = await showEmail([runKey]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Your key is [hidden, ");
    expect(result.stdout).not.toContain(KEY);
  });
});

describe("show-email only reads", () => {
  test("it calls no model and changes no row", async () => {
    const runKey = await testModelRun("Say hello to Jane.");
    await emailRun("An email.", "2026-12-23T10:00:00.001Z");
    const before = await everyRowOfTheDatabase();
    await showEmail([runKey]);
    await showEmail([], "1\n");
    expect(await everyRowOfTheDatabase()).toEqual(before);
    expect(model.received).toHaveLength(0);
  });
});
