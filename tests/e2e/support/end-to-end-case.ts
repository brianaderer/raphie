import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";
import { readSettings } from "../../../src/config/config.ts";
import { type CliResult, runCli } from "../../support/run-cli.ts";
import { EndToEndMode, type EndToEndPath } from "./mode.ts";
import { outcomeLines, placeholdersIn } from "./outcome.ts";
import type { RecordedOutcome } from "./recording.ts";
import { type NamedSecret, readRecording, writeRecording } from "./recording-file.ts";
import { RecordingServer } from "./recording-server.ts";
import { ReplayServer } from "./replay-server.ts";

export const RECORDINGS_FOLDER = fileURLToPath(new URL("../recordings/", import.meta.url));
const REPOSITORY_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
/** The address the `openai` package uses when none is given. */
const REAL_OPENAI_ADDRESS = "https://api.openai.com/v1";
// Well formed, so the program accepts it, and no key at all, so a request that somehow got past
// the replay server could not be answered.
const NOT_A_KEY = "cold-path-replays-recordings-and-holds-no-key";

/** One end-to-end case: a command line, run as the program, on whichever path was chosen. */
export interface EndToEndCase {
  /** Also the test's name, and, in lower case with dashes, the recording's file name. */
  name: string;
  commandLine: string[];
  /** What must hold of every run with a real model, whatever words it wrote. */
  checkLiveRun(result: CliResult): void | Promise<void>;
  /**
   * What the database holds of the run, without what differs on every run. Given, it joins the
   * outcome the cold path compares.
   */
  readStoredRun?(result: CliResult, environment: Record<string, string>): Promise<unknown>;
}

/**
 * Runs the case on the path given, with the settings given (its log folder, its database), and
 * checks it as that path checks (plans/16-end-to-end-tests.md, Tests).
 */
export async function runEndToEndCase(
  endToEndCase: EndToEndCase,
  path: EndToEndPath,
  environment: Record<string, string>,
): Promise<CliResult> {
  if (path.mode === EndToEndMode.Cold) return runFromTheRecording(endToEndCase, environment);
  const live = { ...environment, OPENAI_API_KEY: path.apiKey ?? "" };
  if (path.mode === EndToEndMode.Hot) return runAgainstTheRealModel(endToEndCase, live);
  return runAndRecord(endToEndCase, live);
}

async function runFromTheRecording(
  endToEndCase: EndToEndCase,
  environment: Record<string, string>,
): Promise<CliResult> {
  const file = recordingFileOf(endToEndCase);
  const recording = readRecording(file, endToEndCase.name);
  const replay = await ReplayServer.serving({
    caseName: endToEndCase.name,
    file: relative(REPOSITORY_ROOT, file),
    exchanges: recording.exchanges,
  });
  try {
    const result = await runCli(endToEndCase.commandLine, {
      environment: { ...environment, OPENAI_API_KEY: NOT_A_KEY, OPENAI_BASE_URL: replay.url },
    });
    replay.checkTheRunMatchedTheRecording();
    expect(await outcomeOf(endToEndCase, result, environment)).toEqual(
      expectedOutcomeOf(recording.outcome),
    );
    return result;
  } finally {
    await replay.close();
  }
}

async function runAgainstTheRealModel(
  endToEndCase: EndToEndCase,
  environment: Record<string, string>,
): Promise<CliResult> {
  const result = await runCli(endToEndCase.commandLine, {
    environment: { ...environment, OPENAI_BASE_URL: REAL_OPENAI_ADDRESS },
  });
  await endToEndCase.checkLiveRun(result);
  return result;
}

/** A hot run through the recording server; its file is written only when the run's checks hold. */
async function runAndRecord(
  endToEndCase: EndToEndCase,
  environment: Record<string, string>,
): Promise<CliResult> {
  const recorder = await RecordingServer.forwardingTo(REAL_OPENAI_ADDRESS);
  try {
    const result = await runCli(endToEndCase.commandLine, {
      environment: { ...environment, OPENAI_BASE_URL: recorder.url },
    });
    await endToEndCase.checkLiveRun(result);
    const recording = {
      caseName: endToEndCase.name,
      recordedAt: new Date().toISOString(),
      commit: currentCommit(),
      exchanges: recorder.exchanges,
      outcome: await outcomeOf(endToEndCase, result, environment),
    };
    writeRecording(recordingFileOf(endToEndCase), recording, namedSecretsOf(environment));
    return result;
  } finally {
    await recorder.close();
  }
}

async function outcomeOf(
  endToEndCase: EndToEndCase,
  result: CliResult,
  environment: Record<string, string>,
): Promise<RecordedOutcome> {
  const printed = {
    exitCode: result.exitCode,
    stdout: outcomeLines(result.stdout),
    stderr: outcomeLines(result.stderr),
  };
  if (endToEndCase.readStoredRun === undefined) return printed;
  return { ...printed, storedRun: await endToEndCase.readStoredRun(result, environment) };
}

/** The recorded outcome with today's placeholders, which a recording made earlier may lack. */
function expectedOutcomeOf(recorded: RecordedOutcome): RecordedOutcome {
  return {
    ...recorded,
    stdout: placeholdersIn(recorded.stdout),
    stderr: placeholdersIn(recorded.stderr),
  };
}

/** The case's file, named for the case in lower case with dashes for spaces and punctuation. */
function recordingFileOf(endToEndCase: EndToEndCase): string {
  const fileName = endToEndCase.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return join(RECORDINGS_FOLDER, `${fileName}.json`);
}

function currentCommit(): string {
  return execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
}

/**
 * The program's own secret values for these settings (src/config/config.ts), each named by the
 * setting that holds it, so a refusal to write can say which one it found.
 */
function namedSecretsOf(environment: Record<string, string>): NamedSecret[] {
  const values = readSettings(environment).log.secretValues ?? [];
  return values.map((value) => ({ name: settingHolding(environment, value), value }));
}

function settingHolding(environment: Record<string, string>, value: string): string {
  const holder = Object.entries(environment).find(([, each]) => each.includes(value));
  return holder?.[0] ?? "a secret setting";
}
