import { describe, expect, test, vi } from "vitest";
import { LocalServer, replyWith } from "../support/local-server.ts";
import { runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

describe("the command line, given no command it knows", () => {
  test("prints the usage line and exits 2 when no command is given", async () => {
    const result = await runCli([]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toMatch(/^Usage: /m);
  });

  test("names the command it did not recognise", async () => {
    const result = await runCli(["make-coffee"]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("make-coffee");
  });
});

describe("an option that does not exist", () => {
  test.each([
    [["test-endpoint", "--bdy", "x"], "--bdy"],
    [["test-model", "--nope"], "--nope"],
    [["test-endpoint", "--helper-stub"], "--helper-stub"],
  ])("%j exits 2, names the option and shows no stack", async (commandLine, option) => {
    const result = await runCli(commandLine, { environment: { OPENAI_API_KEY: "test-key" } });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(option);
    expect(result.stderr).not.toMatch(/^\s+at /m);
  });
});

describe("the developer's own settings", () => {
  test("do not reach a command a test runs", async () => {
    vi.stubEnv("HELPER_MAX_ATTEMPTS", "1");
    const server = await LocalServer.answering(replyWith(503, {}));
    const scratch = createScratchFolder("usage");
    const environment = { LOG_DIRECTORY: scratch, HELPER_FIRST_BACKOFF_MS: "5" };
    await runCli(["test-endpoint", server.url, "--body", "{}"], { environment });
    await server.close();
    removeScratchFolder(scratch);
    vi.unstubAllEnvs();
    expect(server.received).toHaveLength(3);
  });
});
