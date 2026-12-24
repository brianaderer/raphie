import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase, runQuery, tableNamesIn } from "../support/database.ts";
import { freePort } from "../support/free-port.ts";
import { LocalServer, replyAfter, replyWith, replyWithEvents } from "../support/local-server.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const KEY = "test-key-that-must-not-be-shown";
const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
// A message for a person, not a program error: no line of a stack trace.
const A_STACK_TRACE = /^\s+at /m;

let logFolder: string;
let server: LocalServer | undefined;
let databaseUrl: string;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
});

beforeEach(() => {
  logFolder = createScratchFolder("test-model");
});

afterEach(async () => {
  await server?.close();
  server = undefined;
  removeScratchFolder(logFolder);
});

async function testModel(
  replies: Parameters<typeof LocalServer.answering>,
  more: Record<string, string> = {},
  commandArguments = ["Say hello to Jane."],
) {
  server = await LocalServer.answering(...replies);
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: KEY,
    OPENAI_BASE_URL: server.url,
    OPENAI_FIRST_BACKOFF_MS: "5",
    DATABASE_URL: databaseUrl,
    ...more,
  };
  return runCli(["test-model", ...commandArguments], { environment });
}

function everythingPrinted(result: CliResult): string {
  return result.stdout + result.stderr;
}

/**
 * Every row of every table the tool keeps, as one text, read straight from Postgres. Binary
 * columns, where the checkpointer keeps a run's state, are read as the text they hold.
 */
async function everyRowOfTheDatabase(): Promise<string> {
  const tables = await tableNamesIn(databaseUrl);
  const rows = await Promise.all(
    tables.map((table) => runQuery(databaseUrl, `select * from "${table}"`)),
  );
  return JSON.stringify(rows, binaryAsText);
}

function binaryAsText(_name: string, value: unknown): unknown {
  const { type, data } = (value ?? {}) as { type?: unknown; data?: unknown };
  if (type !== "Buffer" || !Array.isArray(data)) return value;
  return Buffer.from(data).toString("utf8");
}

function runKeyPrinted(result: CliResult): string {
  const runKey = /^Run: (\S+)$/m.exec(result.stdout)?.[1];
  if (runKey === undefined) throw new Error(`no run key in:\n${everythingPrinted(result)}`);
  return runKey;
}

describe("test-model", () => {
  test("prints the model's text and exits 0", async () => {
    const result = await testModel([HELLO]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Hello Jane.");
  });

  test("sends the prompt it was given", async () => {
    await testModel([HELLO]);
    expect(JSON.parse(server?.received[0]?.body ?? "{}").input).toBe("Say hello to Jane.");
  });

  test("asks for prompt caching unless the setting turns it off", async () => {
    await testModel([HELLO]);
    expect(JSON.parse(server?.received[0]?.body ?? "{}")).toHaveProperty("prompt_cache_key");
    await server?.close();
    await testModel([HELLO], { OPENAI_PROMPT_CACHING: "off" });
    expect(JSON.parse(server?.received[0]?.body ?? "{}")).not.toHaveProperty("prompt_cache_key");
  });

  test("shows the request's status before the text, and the provider, model and attempts after", async () => {
    const result = await testModel([UNAVAILABLE, HELLO]);
    const output = result.stdout;
    expect(output.indexOf("attempt 1")).toBeLessThan(output.indexOf("Hello"));
    expect(output).toContain("retry in");
    expect(output.indexOf("retry in")).toBeLessThan(output.indexOf("Hello"));
    expect(output).toMatch(/Provider: openai\nModel: \S+\nAttempts: 2/);
  });

  test("prints the tally's figures for the model", async () => {
    const result = await testModel([UNAVAILABLE, HELLO]);
    expect(result.stdout).toMatch(/2 calls, 1 failed/);
  });

  test("prints an alert on standard error for a failed attempt", async () => {
    const result = await testModel([UNAVAILABLE, HELLO]);
    expect(result.stderr).toMatch(/^ALERT {2}model {2}failed/m);
  });

  test("prints an alert for a request over the slow limit", async () => {
    const result = await testModel([replyAfter(300, HELLO)], { OPENAI_SLOW_ALERT_MS: "100" });
    expect(result.stderr).toMatch(/^ALERT {2}model {2}slow/m);
  });

  test("prints no alert for a quick success", async () => {
    const result = await testModel([HELLO]);
    expect(result.stderr).not.toContain("ALERT");
  });

  test("when every attempt fails, prints each attempt and exits 1", async () => {
    const result = await testModel([UNAVAILABLE]);
    expect(result.exitCode).toBe(1);
    expect(
      result.stderr.match(/attempt \d: answered, unavailable \(503\)/g)?.length,
    ).toBeGreaterThanOrEqual(2);
  });

  test("leaves the whole exchange in the request log and the call in the tally's file", async () => {
    const result = await testModel([HELLO]);
    const logPath = /^Log: (.+)$/m.exec(result.stdout)?.[1] ?? "";
    expect(readFileSync(logPath, "utf8")).toContain("Say hello to Jane.");
    expect(readFileSync(logPath, "utf8")).toContain("Hello Jane.");
    expect(readdirSync(logFolder).some((file) => file.startsWith("model-calls-"))).toBe(true);
  });

  test("never shows the key, on screen or in the log", async () => {
    const result = await testModel([UNAVAILABLE, HELLO]);
    expect(everythingPrinted(result)).not.toContain(KEY);
    for (const file of readdirSync(logFolder))
      expect(readFileSync(join(logFolder, file), "utf8")).not.toContain(KEY);
  });

  test("without a key, says which variable is missing and exits 2", async () => {
    const result = await testModel([HELLO], { OPENAI_API_KEY: "" });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("OPENAI_API_KEY");
    expect(server?.received).toHaveLength(0);
  });
});

describe("test-model, when the model's answer repeats the key", () => {
  const SPLIT_AT = 12;
  const REPEATED_IN_TWO_PIECES = replyWithEvents(
    eventsOfAnAnswer("m", ["Your key is ", KEY.slice(0, SPLIT_AT), KEY.slice(SPLIT_AT), "."]),
  );

  test("the key is not shown as the answer streams in, though it arrives in two pieces", async () => {
    // A database of its own: the run's checkpoints keep the answer as it was written.
    const result = await testModel([REPEATED_IN_TWO_PIECES], {
      DATABASE_URL: await createTestDatabase(),
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).not.toContain(KEY.slice(0, SPLIT_AT));
    expect(result.stdout).toContain(`Your key is [hidden, ${KEY.length} characters].`);
  });
});

describe("test-model, when the answer ends with what could be the start of the key", () => {
  test("the end held back is printed once the answer is complete", async () => {
    const endsLikeTheKey = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane, ", "test-"]));
    const result = await testModel([endsLikeTheKey]);
    expect(result.stdout).toContain("Hello Jane, test-\n");
  });
});

describe("test-model, when a service repeats the key back", () => {
  const REPEATS_THE_KEY = replyWith(401, {
    error: { message: `Incorrect API key provided: ${KEY}` },
  });

  test("the key is not printed, though the service's answer that held it is", async () => {
    const result = await testModel([REPEATS_THE_KEY]);
    expect(result.stderr).toContain("Incorrect API key provided");
    expect(everythingPrinted(result)).not.toContain(KEY);
  });

  test("the key is in no log file, though the answer that held it is", async () => {
    await testModel([REPEATS_THE_KEY]);
    const logs = readdirSync(logFolder).map((file) => readFileSync(join(logFolder, file), "utf8"));
    expect(logs.join("")).toContain("Incorrect API key provided");
    expect(logs.join("")).not.toContain(KEY);
  });

  test("the key is in no row of the database, though the answer that held it is", async () => {
    const runKey = runKeyPrinted(await testModel([REPEATS_THE_KEY]));
    const stored = await everyRowOfTheDatabase();
    expect(stored).toContain(runKey);
    expect(stored).toContain("Incorrect API key provided");
    expect(stored).not.toContain(KEY);
  });

  test("a key with a line break in it is refused before any request, and not shown", async () => {
    const result = await testModel([HELLO], { OPENAI_API_KEY: "first-half-of-key\nsecond-half" });
    expect(result.exitCode).toBe(2);
    expect(everythingPrinted(result)).not.toContain("second-half");
  });

  test("a key too short to be searched for is refused before any request, and not shown", async () => {
    const result = await testModel([HELLO], { OPENAI_API_KEY: "dummy77" });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("OPENAI_API_KEY");
    expect(everythingPrinted(result)).not.toContain("dummy77");
    expect(server?.received).toHaveLength(0);
  });
});

describe("test-model's record in the database", () => {
  test("prints the run's key", async () => {
    const result = await testModel([HELLO]);
    expect(runKeyPrinted(result)).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("records the run as succeeded, with what it was asked", async () => {
    const runKey = runKeyPrinted(await testModel([HELLO]));
    const [run] = await runQuery(databaseUrl, "select * from pipeline_runs where run_key = $1", [
      runKey,
    ]);
    expect(run).toMatchObject({ status: "succeeded", input: { input: "Say hello to Jane." } });
  });

  test("records every attempt under the run, with the key the request went out with", async () => {
    const runKey = runKeyPrinted(await testModel([UNAVAILABLE, HELLO]));
    const rows = await runQuery(
      databaseUrl,
      "select attempt, status, request_key, service from api_responses where run_key = $1 order by attempt",
      [runKey],
    );
    const sentWith = server?.received.map((request) => request.headers["idempotency-key"]);
    expect(rows.map((row) => row.status)).toEqual([503, 200]);
    expect(rows.map((row) => row.request_key)).toEqual(sentWith);
    expect(rows[0]?.service).toMatch(/^openai /);
  });

  test("goes through the hello graph: its call is stored under the graph's step", async () => {
    const runKey = runKeyPrinted(await testModel([HELLO]));
    const steps = await runQuery(databaseUrl, "select step from api_responses where run_key = $1", [
      runKey,
    ]);
    expect(steps).toEqual([{ step: "hello" }]);
  });

  test("has no --resume: it is refused with exit 2, no run is started and nothing is sent", async () => {
    const runKey = randomUUID();
    const result = await testModel([HELLO], {}, ["Say hello to Jane.", "--resume", runKey]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--resume");
    expect(server?.received).toHaveLength(0);
    expect(
      await runQuery(databaseUrl, "select 1 from pipeline_runs where run_key = $1", [runKey]),
    ).toEqual([]);
  });

  test("records each attempt exactly as it was sent, and when it was sent and answered", async () => {
    const runKey = runKeyPrinted(await testModel([HELLO]));
    const [row] = await runQuery(
      databaseUrl,
      "select request, sent_at, answered_at, duration_ms from api_responses where run_key = $1",
      [runKey],
    );
    const request = row?.request as { body: unknown };
    expect(request.body).toEqual(JSON.parse(server?.received[0]?.body ?? "{}"));
    const sentAt = row?.sent_at as Date;
    const answeredAt = row?.answered_at as Date;
    expect(answeredAt.getTime() - sentAt.getTime()).toBe(row?.duration_ms);
  });

  test("records a run whose request failed as failed, with the reason", async () => {
    const runKey = runKeyPrinted(await testModel([UNAVAILABLE]));
    const [run] = await runQuery(databaseUrl, "select * from pipeline_runs where run_key = $1", [
      runKey,
    ]);
    expect(run).toMatchObject({ status: "failed" });
    expect(String(run?.failure)).toContain("No usable answer");
  });

  test("with a database nothing answers at, says so, exits 1 and asks the model nothing", async () => {
    const result = await testModel([HELLO], {
      DATABASE_URL: "postgres://someone:a-password@127.0.0.1:9/raphie",
    });
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("could not be reached");
    expect(result.stderr).not.toContain("a-password");
    expect(result.stderr).not.toMatch(A_STACK_TRACE);
    expect(server?.received).toHaveLength(0);
  });

  test("when its own Postgres cannot be started, says what to check, exits 1 and asks the model nothing", {
    timeout: 60_000,
  }, async () => {
    const aFile = join(logFolder, "a-file");
    writeFileSync(aFile, "not a folder");
    const result = await testModel([HELLO], {
      DATABASE_URL: "",
      DATABASE_DIRECTORY: join(aFile, "postgres"),
      DATABASE_PORT: String(await freePort()),
    });
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("The database could not be started");
    expect(result.stderr).toContain("DATABASE_DIRECTORY");
    expect(result.stderr).not.toMatch(A_STACK_TRACE);
    expect(server?.received).toHaveLength(0);
  });
});
