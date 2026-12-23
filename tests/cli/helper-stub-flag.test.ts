import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { LocalServer, replyWith } from "../support/local-server.ts";
import { runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

let logFolder: string;
let elsewhere: LocalServer | undefined;

beforeEach(() => {
  logFolder = createScratchFolder("stub-flag");
});

afterEach(async () => {
  await elsewhere?.close();
  elsewhere = undefined;
  removeScratchFolder(logFolder);
});

function run(commandLine: string[], environment: Record<string, string> = {}) {
  return runCli(commandLine, { environment: { LOG_DIRECTORY: logFolder, ...environment } });
}

describe("the --helper-stub flag", () => {
  test("given bare before a command, leaves the command to run", async () => {
    // show-log draws no answer from the stand-in, so nothing here is left to chance.
    const result = await run(["--helper-stub", "show-log", "no-such-file.log"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("There is no log at no-such-file.log");
  });

  test("with a scenario and no URL given, test-endpoint gets hints from the stand-in and says so", async () => {
    const result = await run([
      "--helper-stub",
      "high-confidence",
      "test-endpoint",
      "--body",
      '{"name":"Big Bet Sports"}',
    ]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("stand-in");
    expect(result.stdout).toContain("Status: 200");
    expect(result.stdout).toContain('"confidence": 0.85');
  });

  test("written with an equals sign, it works the same", async () => {
    const result = await run([
      "--helper-stub=low-confidence",
      "test-endpoint",
      "--body",
      '{"name":"x"}',
    ]);
    expect(result.stdout).toContain('"confidence": 0.15');
  });

  test("wins over a HELPER_URL that points elsewhere, and nothing is sent there", async () => {
    elsewhere = await LocalServer.answering(replyWith(200, { from: "elsewhere" }));
    const result = await run(
      ["--helper-stub", "high-confidence", "test-endpoint", "--body", '{"name":"x"}'],
      {
        HELPER_URL: elsewhere.url,
      },
    );
    expect(result.stdout).toContain('"confidence": 0.85');
    expect(elsewhere.received).toHaveLength(0);
  });

  test("does not claim the stand-in is answering when another URL is given", async () => {
    elsewhere = await LocalServer.answering(replyWith(200, { from: "elsewhere" }));
    const result = await run([
      "--helper-stub",
      "high-confidence",
      "test-endpoint",
      elsewhere.url,
      "--body",
      "{}",
    ]);
    expect(result.stdout).toContain('"from": "elsewhere"');
    expect(result.stdout).not.toContain("stand-in");
  });

  test("an unknown scenario is refused with exit 2, naming the flag and the scenarios", async () => {
    const result = await run(["--helper-stub=sideways", "test-endpoint"]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--helper-stub");
    expect(result.stderr).toContain("always-unavailable");
  });

  test("always-unavailable makes test-endpoint fail as the real endpoint does today", async () => {
    const result = await run(
      ["--helper-stub=always-unavailable", "test-endpoint", "--body", '{"name":"x"}'],
      {
        HELPER_FIRST_BACKOFF_MS: "5",
      },
    );
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("No usable answer after 3 attempt(s)");
  });
});

describe("without the flag", () => {
  test("test-endpoint with no URL goes to HELPER_URL", async () => {
    elsewhere = await LocalServer.answering(replyWith(200, { from: "elsewhere" }));
    const result = await run(["test-endpoint", "--body", '{"name":"x"}'], {
      HELPER_URL: elsewhere.url,
    });
    expect(result.stdout).toContain('"from": "elsewhere"');
    expect(result.stdout).not.toContain("stand-in");
  });

  test("a HELPER_URL that is not a URL is refused with exit 2, naming the variable", async () => {
    const result = await run(["test-endpoint", "--body", '{"name":"x"}'], {
      HELPER_URL: "not a url",
    });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("HELPER_URL");
  });
});
