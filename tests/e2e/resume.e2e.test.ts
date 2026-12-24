import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase, runQuery } from "../support/database.ts";
import type { CliResult } from "../support/run-cli.ts";
import { runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import {
  checkEveryEmailHolds,
  RIVERLINE,
  STEADY_SETTINGS,
  writeEmailCommandLine,
} from "./support/email-case.ts";
import { type EndToEndCase, runEndToEndCase } from "./support/end-to-end-case.ts";
import { readEndToEndPath } from "./support/mode.ts";
import { ReplayServer } from "./support/replay-server.ts";
import { checkShownIsTheStoredEmail } from "./support/shown-email.ts";
import { checkEmailsStoredAre } from "./support/stored-email.ts";
import { runKeyPrinted, storedRunOf } from "./support/stored-run.ts";

/**
 * The one resume, `resume <run key> [--from <checkpoint id>]`, end to end
 * (plans/11-checkpointer.md, plans/16-end-to-end-tests.md): a run started by its own command,
 * then continued as a person continues it, each command its own process, against the real
 * database and checkpointer, with only the model provider recorded.
 */

const path = readEndToEndPath(process.env);

const HELLO_COMMAND_LINE = ["test-model", "Say hello to Jane in one sentence."];
// The lines test-model and a hello run's resume print around the model's own words.
const LINE_OF_THE_COMMAND = /^(Run: |Log: |Provider: |Model: |Attempts: |Tally, |· )/;
// A line of list-checkpoints: the checkpoint's id, the step whose result it holds, its time.
const CHECKPOINT_LINE = /^([0-9a-f-]{36}) {2}(\S+) /;

let databaseUrl: string;
let logFolder: string;

beforeEach(async () => {
  // A database of its own for each case, so "no run was created" counts this case's runs alone.
  databaseUrl = await createTestDatabase();
  logFolder = createScratchFolder("e2e-resume");
});

afterEach(() => {
  removeScratchFolder(logFolder);
});

function settings(): Record<string, string> {
  return { ...STEADY_SETTINGS, LOG_DIRECTORY: logFolder, DATABASE_URL: databaseUrl };
}

/** The key test-model printed first, on standard output. */
function helloRunKeyOf(result: CliResult): string {
  const runKey = /^Run: (\S+)$/m.exec(result.stdout)?.[1];
  if (runKey === undefined) throw new Error(`No run key was printed:\n${result.stdout}`);
  return runKey;
}

/**
 * The id of the last checkpoint list-checkpoints shows as holding the step's result, as a
 * person reads it off the list: for the write step, the draft that passed.
 */
function checkpointIdOf(listed: CliResult, step: string): string {
  const ids = listed.stdout
    .split("\n")
    .map((line) => CHECKPOINT_LINE.exec(line) ?? [])
    .filter(([, , listedStep]) => listedStep === step)
    .map(([, id]) => id);
  const id = ids.at(-1);
  if (id === undefined)
    throw new Error(`No checkpoint of the step ${step} was listed:\n${listed.stdout}`);
  return id;
}

/** The result of the command at that place in the case, the first being 0. */
function resultAt(results: CliResult[], index: number): CliResult {
  const result = results[index];
  if (result === undefined) throw new Error(`The case ran no command at ${index}.`);
  return result;
}

/** The model's own words in what a hello run printed. */
function answerIn(result: CliResult): string {
  const words = result.stdout.split("\n").filter((line) => !LINE_OF_THE_COMMAND.test(line));
  return words.join("\n").trim();
}

function expectEveryCommandWorked(results: CliResult[]): void {
  for (const result of results) expect(result.exitCode, result.stdout + result.stderr).toBe(0);
}

async function runsRecorded(): Promise<unknown[]> {
  return runQuery(databaseUrl, "select run_key from pipeline_runs");
}

describe(`the one resume, end to end, on the ${path.mode} path`, () => {
  // Each test's name is written out, and is the case's name, so `-t "<name>"` picks it out.
  test("resume a finished test-model run from its last checkpoint", async ({ task }) => {
    await runEndToEndCase(
      {
        name: task.name,
        commandLine: HELLO_COMMAND_LINE,
        followedBy: [(earlier) => ["resume", helloRunKeyOf(resultAt(earlier, 0))]],
        checkLiveRun(resumed, results) {
          expectEveryCommandWorked(results);
          expect(answerIn(resumed)).toBe(answerIn(resultAt(results, 0)));
        },
        checkRequests([sentByTheRun, sentByTheResume]) {
          expect(sentByTheRun).toHaveLength(1);
          expect(sentByTheResume).toEqual([]);
        },
      },
      path,
      settings(),
    );
  });

  test("resume a test-model run from its first checkpoint", async ({ task }) => {
    await runEndToEndCase(
      {
        name: task.name,
        commandLine: HELLO_COMMAND_LINE,
        followedBy: [
          (earlier) => ["list-checkpoints", helloRunKeyOf(resultAt(earlier, 0))],
          (earlier) => [
            "resume",
            helloRunKeyOf(resultAt(earlier, 0)),
            "--from",
            checkpointIdOf(resultAt(earlier, 1), "input"),
          ],
        ],
        checkLiveRun(resumed, results) {
          expectEveryCommandWorked(results);
          expect(resumed.stdout).toMatch(/^Provider: openai$/m);
          expect(answerIn(resumed)).toMatch(/[A-Za-z]/);
        },
        checkRequests([sentByTheRun, sentByTheListing, sentByTheResume]) {
          expect(sentByTheListing).toEqual([]);
          expect(sentByTheResume).toHaveLength(1);
          expect(sentByTheResume).toEqual(sentByTheRun);
        },
      },
      path,
      settings(),
    );
  });

  test("resume a write-email run from its last checkpoint and from earlier ones", async ({
    task,
  }) => {
    await runEndToEndCase(resumedEmailCase(task.name), path, settings());
  });

  test("resume a test-model run from a checkpoint it does not have", async ({ task }) => {
    const unknown = randomUUID();
    const resumed = await runEndToEndCase(
      {
        name: task.name,
        commandLine: HELLO_COMMAND_LINE,
        followedBy: [
          (earlier) => ["resume", helloRunKeyOf(resultAt(earlier, 0)), "--from", unknown],
        ],
        checkLiveRun(refused) {
          expect(refused.exitCode).toBe(2);
        },
        checkRequests([, sentByTheResume]) {
          expect(sentByTheResume).toEqual([]);
        },
      },
      path,
      settings(),
    );
    expect(resumed.exitCode).toBe(2);
    expect(resumed.stdout).toBe("");
    expect(resumed.stderr).toContain(`has no checkpoint ${unknown}`);
    expect(await runsRecorded()).toHaveLength(1);
  });
});

/**
 * An email written, then resumed three ways: from its last checkpoint, which sends nothing and
 * prints the saved email; from the checkpoint that holds the helper's hints, which builds the
 * first draft's request again; and from the one that holds the written draft, which scores the
 * same email again and prints it. Then the viewer, which shows the email stored last.
 *
 * The run's own steps and the two resumes that ran steps each store an email; the resume of the
 * finished run runs nothing and stores none.
 */
function resumedEmailCase(name: string): EndToEndCase {
  const keyOf = (earlier: CliResult[]) => runKeyPrinted(resultAt(earlier, 0));
  const fromStep = (step: string) => (earlier: CliResult[]) => [
    "resume",
    keyOf(earlier),
    "--from",
    checkpointIdOf(resultAt(earlier, 2), step),
  ];
  return {
    name,
    commandLine: writeEmailCommandLine("high-confidence", RIVERLINE),
    followedBy: [
      (earlier) => ["resume", keyOf(earlier)],
      (earlier) => ["list-checkpoints", keyOf(earlier)],
      fromStep("hints"),
      fromStep("write"),
      (earlier) => ["show-email", keyOf(earlier)],
    ],
    async checkLiveRun(_shown, results) {
      expectEveryCommandWorked(results);
      const written = resultAt(results, 0);
      const fromTheDraft = resultAt(results, 4);
      await checkEveryEmailHolds(written, RIVERLINE);
      expect(resultAt(results, 1).stdout).toBe(written.stdout);
      await checkEveryEmailHolds(resultAt(results, 3), RIVERLINE);
      expect(fromTheDraft.stdout).toBe(written.stdout);
    },
    checkRequests([
      byTheRun = [],
      byTheResume,
      byTheListing,
      fromTheHints = [],
      fromTheDraft,
      byTheViewer,
    ]) {
      expect(byTheResume).toEqual([]);
      expect(byTheListing).toEqual([]);
      expect(fromTheHints[0]).toEqual(byTheRun[0]);
      expect(fromTheDraft).toEqual([byTheRun.at(-1)]);
      expect(byTheViewer).toEqual([]);
    },
    checkOnEveryPath: (results, environment) =>
      checkEachEmailProducedIsStored(results, environment.DATABASE_URL ?? ""),
    readStoredRun: (results, environment) =>
      storedRunOf(environment.DATABASE_URL ?? "", keyOf(results)),
  };
}

/** From the database and the commands themselves, whatever path ran them. */
async function checkEachEmailProducedIsStored(
  results: CliResult[],
  databaseUrl: string,
): Promise<void> {
  const runKey = runKeyPrinted(resultAt(results, 0));
  const [written, , , fromTheHints, fromTheDraft] = results.map((result) => result.stdout);
  const printedByStepsThatRan = [written ?? "", fromTheHints ?? "", fromTheDraft ?? ""];
  await checkEmailsStoredAre(databaseUrl, runKey, printedByStepsThatRan);
  const storedLast = { runKey, inputs: RIVERLINE, standardOutput: fromTheDraft ?? "" };
  checkShownIsTheStoredEmail(resultAt(results, 5), storedLast);
}

describe("resume, given a run key no run has", () => {
  // It needs no recording: it is refused before any model is asked, whatever the path.
  test("exits 2 naming the key, creates no run, and sends nothing", async () => {
    const nothingRecorded = await ReplayServer.serving({
      caseName: "resume a run key no run has",
      file: "(none)",
      exchanges: [],
    });
    try {
      const unknown = randomUUID();
      const result = await runCli(["resume", unknown], {
        environment: { ...settings(), OPENAI_BASE_URL: nothingRecorded.url },
      });
      expect(result.exitCode).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain(`No pipeline run is recorded under the key ${unknown}.`);
      expect(await runsRecorded()).toEqual([]);
      expect(nothingRecorded.requests).toEqual([]);
    } finally {
      await nothingRecorded.close();
    }
  });
});
