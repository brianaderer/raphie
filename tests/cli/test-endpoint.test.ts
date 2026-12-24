import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { EventName } from "../../src/events/events.ts";
import { LocalServers, replyWith } from "../support/local-server.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const HINTS = { vertical: "igaming", confidence: 0.85 };
const BODY = '{"name":"Big Bet Sports"}';

let logFolder: string;
const servers = new LocalServers();

beforeEach(() => {
  logFolder = createScratchFolder("cli");
});

afterEach(async () => {
  await servers.closeAll();
  removeScratchFolder(logFolder);
});

/** Runs the command with quick limits and a log folder of its own. */
function testEndpoint(commandArguments: string[], typedInput?: string): Promise<CliResult> {
  const environment = {
    LOG_DIRECTORY: logFolder,
    HELPER_ATTEMPT_TIMEOUT_MS: "500",
    HELPER_FIRST_BACKOFF_MS: "10",
    HELPER_TOTAL_BUDGET_MS: "3000",
  };
  return runCli(["test-endpoint", ...commandArguments], { environment, typedInput });
}

function logPathPrintedBy(result: CliResult): string {
  return /^Log: (.+)$/m.exec(result.stdout)?.[1] ?? "no log path was printed";
}

describe("test-endpoint, given a URL and a body", () => {
  test("prints the status and the body the server sent, and exits 0", async () => {
    const local = await servers.answering(replyWith(200, HINTS));
    const result = await testEndpoint([local.url, "--body", BODY]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Status: 200");
    expect(result.stdout).toContain('"vertical": "igaming"');
  });

  test("sends the body it was given, as a POST", async () => {
    const local = await servers.answering(replyWith(200, HINTS));
    await testEndpoint([local.url, "--body", BODY]);
    expect(local.received[0]).toMatchObject({ method: "POST", body: BODY });
  });

  test("says how many attempts it took", async () => {
    const local = await servers.answering(replyWith(503, {}), replyWith(200, HINTS));
    const result = await testEndpoint([local.url, "--body", BODY]);
    expect(result.stdout).toContain("Attempts: 2");
  });

  test("says it is sending before the answer arrives", async () => {
    const local = await servers.answering(replyWith(200, HINTS));
    const result = await testEndpoint([local.url, "--body", BODY]);
    expect(result.stdout.indexOf("Sending")).toBeLessThan(result.stdout.indexOf("Status:"));
    expect(result.stdout).toContain(local.url);
  });

  test("against a server that always answers 503, prints each attempt's outcome and exits 1", async () => {
    const local = await servers.answering(replyWith(503, { error: "unavailable" }));
    const result = await testEndpoint([local.url, "--body", BODY]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("No usable answer after 3 attempt(s)");
    expect(result.stderr.match(/attempt \d: answered, unavailable \(503\)/g)).toHaveLength(3);
  });

  test("on a 400, says the request was rejected and exits 1", async () => {
    const local = await servers.answering(replyWith(400, { error: "name is required" }));
    const result = await testEndpoint([local.url, "--body", "{}"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("rejected with status 400");
    expect(result.stderr).toContain("name is required");
  });

  test("prints the path of a log file that exists and holds this request", async () => {
    const local = await servers.answering(replyWith(200, HINTS));
    const result = await testEndpoint([local.url, "--body", BODY]);
    const logPath = logPathPrintedBy(result);
    expect(existsSync(logPath)).toBe(true);
    expect(readFileSync(logPath, "utf8")).toContain(local.url);
  });

  test("prints the log path after a failed request too", async () => {
    const local = await servers.answering(replyWith(503, {}));
    const result = await testEndpoint([local.url, "--body", BODY]);
    expect(readFileSync(logPathPrintedBy(result), "utf8")).toContain(EventName.RequestFailed);
  });
});

describe("test-endpoint, given something it cannot send", () => {
  test("refuses a body that is not JSON with exit 2, and makes no request", async () => {
    const local = await servers.answering(replyWith(200, HINTS));
    const result = await testEndpoint([local.url, "--body", "{not json"]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("not JSON");
    expect(local.received).toHaveLength(0);
  });

  test("refuses a URL carrying a name and password with exit 2, without repeating them", async () => {
    const result = await testEndpoint([
      "http://someone:hunter2hunter2@127.0.0.1:9/",
      "--body",
      BODY,
    ]);
    expect(result.exitCode).toBe(2);
    expect(result.stdout + result.stderr).not.toContain("hunter2hunter2");
  });

  test("refuses a URL that is not a URL with exit 2", async () => {
    const result = await testEndpoint(["not a url", "--body", BODY]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("not a URL");
  });
});

describe("test-endpoint, given less than it needs", () => {
  test("with no arguments, uses answers typed on standard input for the URL and the body", async () => {
    const local = await servers.answering(replyWith(200, HINTS));
    // Not the body the command offers by default, so a lost line cannot pass for a typed one.
    const typedBody = '{"name":"Typed Co"}';
    const result = await testEndpoint([], `${local.url}\n${typedBody}\n`);
    expect(result.exitCode).toBe(0);
    expect(local.received[0]?.body).toBe(typedBody);
  });

  test("with a URL and no body, asks for the body only", async () => {
    const local = await servers.answering(replyWith(200, HINTS));
    const result = await testEndpoint([local.url], `${BODY}\n`);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).not.toContain("URL [");
    expect(local.received[0]?.body).toBe(BODY);
  });
});
