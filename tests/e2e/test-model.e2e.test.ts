import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase } from "../support/database.ts";
import type { CliResult } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import { type EndToEndCase, runEndToEndCase } from "./support/end-to-end-case.ts";
import { readEndToEndPath } from "./support/mode.ts";

const path = readEndToEndPath(process.env);

// The lines test-model prints around the model's own words (src/cli/test-model.ts).
const LINE_OF_THE_COMMAND = /^(Run: |Log: |Provider: |Model: |Attempts: |Tally, |· )/;

const HELLO: Omit<EndToEndCase, "name"> = {
  commandLine: ["test-model", "Say hello to Jane in one sentence."],
  checkLiveRun(result: CliResult) {
    expect(result.exitCode, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toMatch(/^Provider: openai$/m);
    expect(result.stdout).toMatch(/^Model: \S+$/m);
    expect(result.stdout).toMatch(/^Attempts: \d+$/m);
    const words = result.stdout.split("\n").filter((line) => !LINE_OF_THE_COMMAND.test(line));
    expect(words.join(" ")).toMatch(/[A-Za-z]/);
  },
};

let databaseUrl: string;
let logFolder: string;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
});

beforeEach(() => {
  logFolder = createScratchFolder("e2e");
});

afterEach(() => {
  removeScratchFolder(logFolder);
});

describe(`the model command, end to end, on the ${path.mode} path`, () => {
  // Written out, so `-t "<name>"` picks it out: the test runner reads names as they are written.
  test("test-model says hello", async ({ task }) => {
    const environment = { LOG_DIRECTORY: logFolder, DATABASE_URL: databaseUrl };
    await runEndToEndCase({ ...HELLO, name: task.name }, path, environment);
  });
});
