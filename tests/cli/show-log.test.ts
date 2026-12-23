import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { LocalServer, replyWith } from "../support/local-server.ts";
import { runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

let logFolder: string;

beforeEach(() => {
  logFolder = createScratchFolder("show-log");
});

afterEach(() => {
  removeScratchFolder(logFolder);
});

function showLog(...commandArguments: string[]) {
  return runCli(["show-log", ...commandArguments], { environment: { LOG_DIRECTORY: logFolder } });
}

describe("show-log", () => {
  test("prints the events of a request just made, in order, in readable form", async () => {
    const server = await LocalServer.answering(replyWith(200, { ok: true }));
    await runCli(["test-endpoint", server.url, "--body", "{}"], {
      environment: { LOG_DIRECTORY: logFolder },
    });
    await server.close();
    const result = await showLog();
    expect(result.exitCode).toBe(0);
    const started = result.stdout.indexOf("INFO   request started");
    const succeeded = result.stdout.indexOf("INFO   request succeeded");
    expect(started).toBeGreaterThanOrEqual(0);
    expect(succeeded).toBeGreaterThan(started);
  });

  test("prints the file it is given", async () => {
    const file = join(logFolder, "some-other-day.log");
    writeFileSync(
      file,
      '{"time":"2026-12-01T00:00:00.000Z","level":"warn","event":"attempt failed"}\n',
    );
    const result = await showLog(file);
    expect(result.stdout).toContain("2026-12-01 00:00:00.000Z  WARN   attempt failed");
  });

  test("names the file and exits 1 when there is no log", async () => {
    const result = await showLog();
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(logFolder);
  });
});

describe("show-log, given an option it does not have", () => {
  test("refuses it with exit 2, naming the option", async () => {
    const result = await showLog("--sideways");
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--sideways");
  });
});
