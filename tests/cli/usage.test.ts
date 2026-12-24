import { describe, expect, test, vi } from "vitest";
import { createTestDatabase } from "../support/database.ts";
import { LocalServer, replyWith } from "../support/local-server.ts";
import { runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

describe("the command line, given no command", () => {
  test("runs write-email: its first question is asked on standard error", async () => {
    const environment = { OPENAI_API_KEY: "test-key", DATABASE_URL: await createTestDatabase() };
    const result = await runCli([], { environment });
    expect(result.stderr).toContain("Recipient's name: ");
    expect(result.stderr).not.toMatch(/^Usage: /m);
  });
});

describe("help", () => {
  test("prints the usage, every command in it, and exits 0", async () => {
    const result = await runCli(["help"]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toMatch(/^Usage: /m);
    for (const command of ["write-email", "help", "test-endpoint", "test-model", "show-log"])
      expect(result.stdout).toMatch(new RegExp(`^ {2}${command}\\b`, "m"));
  });
});

describe("help, asked for as an option", () => {
  test.each(["--help", "-h"])(
    "%s prints the usage on standard output and exits 0",
    async (option) => {
      const result = await runCli([option]);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toMatch(/^Usage: /m);
      expect(result.stderr).not.toContain("Unknown command");
    },
  );

  test("the usage names both options beside the help command", async () => {
    const result = await runCli(["help"]);
    expect(result.stdout).toMatch(/^ {2}help \| --help \| -h$/m);
  });
});

describe("help, on continuing a run", () => {
  test("offers one way: the resume command, and no command with a resume option", async () => {
    const result = await runCli(["help"]);
    expect(result.stdout).toMatch(/^ {2}resume <run key>/m);
    expect(result.stdout).not.toContain("--resume");
  });
});

describe("the command line, given a command it does not know", () => {
  test("prints the usage line and exits 2", async () => {
    const result = await runCli(["make-coffee"]);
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
