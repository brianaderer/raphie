import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { LocalServer, replyAfter, replyWith, replyWithEvents } from "../support/local-server.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const KEY = "test-key-that-must-not-be-shown";
const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });

let logFolder: string;
let server: LocalServer | undefined;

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
) {
  server = await LocalServer.answering(...replies);
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: KEY,
    OPENAI_BASE_URL: server.url,
    OPENAI_FIRST_BACKOFF_MS: "5",
    ...more,
  };
  return runCli(["test-model", "Say hello to Jane."], { environment });
}

function everythingPrinted(result: CliResult): string {
  return result.stdout + result.stderr;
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

describe("test-model, when a service repeats the key back", () => {
  const REPEATS_THE_KEY = replyWith(401, {
    error: { message: `Incorrect API key provided: ${KEY}` },
  });

  test("the key is in no log file, though the answer that held it is", async () => {
    await testModel([REPEATS_THE_KEY]);
    const logs = readdirSync(logFolder).map((file) => readFileSync(join(logFolder, file), "utf8"));
    expect(logs.join("")).toContain("Incorrect API key provided");
    expect(logs.join("")).not.toContain(KEY);
  });

  test("a key with a line break in it is refused before any request, and not shown", async () => {
    const result = await testModel([HELLO], { OPENAI_API_KEY: "first-half-of-key\nsecond-half" });
    expect(result.exitCode).toBe(2);
    expect(everythingPrinted(result)).not.toContain("second-half");
    expect(server?.received).toHaveLength(0);
  });
});
