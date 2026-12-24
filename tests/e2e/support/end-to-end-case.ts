import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";
import { readSettings } from "../../../src/config/config.ts";
import { type CliResult, runCli } from "../../support/run-cli.ts";
import { EndToEndMode, type EndToEndPath } from "./mode.ts";
import { outcomeLines, placeholdersIn } from "./outcome.ts";
import type { PrintedOutcome, RecordedOutcome, RecordedRequest } from "./recording.ts";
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

/** A command run after a case's first, made from what each command before it printed. */
export type FollowingCommand = (earlier: CliResult[]) => string[];

/**
 * One end-to-end case: a command line, run as the program, on whichever path was chosen; or
 * several, one after another, as a person continues a run they started.
 */
export interface EndToEndCase {
  /** Also the test's name, and, in lower case with dashes, the recording's file name. */
  name: string;
  commandLine: string[];
  /** The commands run after the first, in order, each against the same model provider. */
  followedBy?: readonly FollowingCommand[];
  /**
   * What must hold of every run with a real model, whatever words it wrote: of the last
   * command's result, with every command's result, the first first, beside it.
   */
  checkLiveRun(result: CliResult, everyResult: CliResult[]): void | Promise<void>;
  /**
   * What must hold of the requests each command sent the model provider, in the order of the
   * commands. Checked where a server on this machine sees them: on the cold and record paths.
   */
  checkRequests?(sentByEachCommand: RecordedRequest[][]): void;
  /**
   * What must hold on every path, hot, record and cold alike, of what the commands printed, the
   * first first, and of what they left in the database the settings name. It is asserted from
   * the run itself and never from a recording, so a recording cannot pin a defect as expected.
   */
  checkOnEveryPath?(everyResult: CliResult[], environment: Record<string, string>): Promise<void>;
  /**
   * What the database holds of the run, without what differs on every run. Given, it joins the
   * outcome the cold path compares.
   */
  readStoredRun?(everyResult: CliResult[], environment: Record<string, string>): Promise<unknown>;
}

/** What every command of a case printed, and what each sent the model provider. */
interface CaseRun {
  results: CliResult[];
  sentByEachCommand: RecordedRequest[][];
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
    const replayed = { ...environment, OPENAI_API_KEY: NOT_A_KEY, OPENAI_BASE_URL: replay.url };
    const run = await runEveryCommand(endToEndCase, replayed, () => replay.requests);
    replay.checkTheRunMatchedTheRecording();
    endToEndCase.checkRequests?.(run.sentByEachCommand);
    await endToEndCase.checkOnEveryPath?.(run.results, environment);
    expect(await outcomeOf(endToEndCase, run, environment)).toEqual(
      expectedOutcomeOf(recording.outcome),
    );
    return lastResultOf(run);
  } finally {
    await replay.close();
  }
}

async function runAgainstTheRealModel(
  endToEndCase: EndToEndCase,
  environment: Record<string, string>,
): Promise<CliResult> {
  const live = { ...environment, OPENAI_BASE_URL: REAL_OPENAI_ADDRESS };
  // The program calls the provider itself, so no server here sees its requests.
  const run = await runEveryCommand(endToEndCase, live, () => []);
  await endToEndCase.checkLiveRun(lastResultOf(run), run.results);
  await endToEndCase.checkOnEveryPath?.(run.results, environment);
  return lastResultOf(run);
}

/** A hot run through the recording server; its file is written only when the run's checks hold. */
async function runAndRecord(
  endToEndCase: EndToEndCase,
  environment: Record<string, string>,
): Promise<CliResult> {
  const recorder = await RecordingServer.forwardingTo(REAL_OPENAI_ADDRESS);
  try {
    const throughTheRecorder = { ...environment, OPENAI_BASE_URL: recorder.url };
    const run = await runEveryCommand(endToEndCase, throughTheRecorder, () =>
      recorder.exchanges.map((exchange) => exchange.request),
    );
    await endToEndCase.checkLiveRun(lastResultOf(run), run.results);
    endToEndCase.checkRequests?.(run.sentByEachCommand);
    await endToEndCase.checkOnEveryPath?.(run.results, environment);
    const recording = {
      caseName: endToEndCase.name,
      recordedAt: new Date().toISOString(),
      commit: currentCommit(),
      exchanges: recorder.exchanges,
      outcome: await outcomeOf(endToEndCase, run, environment),
    };
    writeRecording(recordingFileOf(endToEndCase), recording, namedSecretsOf(environment));
    return lastResultOf(run);
  } finally {
    await recorder.close();
  }
}

/**
 * Runs the case's commands one after another with the settings given, and keeps, for each, the
 * requests that `requestsSeen` gained while it ran.
 */
async function runEveryCommand(
  endToEndCase: EndToEndCase,
  environment: Record<string, string>,
  requestsSeen: () => RecordedRequest[],
): Promise<CaseRun> {
  const run: CaseRun = { results: [], sentByEachCommand: [] };
  const commands = [() => endToEndCase.commandLine, ...(endToEndCase.followedBy ?? [])];
  for (const commandLineAfter of commands) {
    const seenBefore = requestsSeen().length;
    run.results.push(await runCli(commandLineAfter(run.results), { environment }));
    run.sentByEachCommand.push(requestsSeen().slice(seenBefore));
  }
  return run;
}

function lastResultOf(run: CaseRun): CliResult {
  const last = run.results.at(-1);
  if (last === undefined) throw new Error("A case runs at least one command.");
  return last;
}

async function outcomeOf(
  endToEndCase: EndToEndCase,
  run: CaseRun,
  environment: Record<string, string>,
): Promise<RecordedOutcome> {
  const last = lastResultOf(run);
  const outcome: RecordedOutcome = printedOutcomeOf(last);
  if (endToEndCase.followedBy !== undefined) {
    outcome.commandsBefore = run.results.slice(0, -1).map(printedOutcomeOf);
  }
  if (endToEndCase.readStoredRun === undefined) return outcome;
  return { ...outcome, storedRun: await endToEndCase.readStoredRun(run.results, environment) };
}

function printedOutcomeOf(result: CliResult): PrintedOutcome {
  return {
    exitCode: result.exitCode,
    stdout: outcomeLines(result.stdout),
    stderr: outcomeLines(result.stderr),
  };
}

/** The recorded outcome with today's placeholders, which a recording made earlier may lack. */
function expectedOutcomeOf(recorded: RecordedOutcome): RecordedOutcome {
  const expected: RecordedOutcome = { ...recorded, ...printedWithPlaceholders(recorded) };
  if (recorded.commandsBefore !== undefined) {
    expected.commandsBefore = recorded.commandsBefore.map(printedWithPlaceholders);
  }
  return expected;
}

function printedWithPlaceholders(printed: PrintedOutcome): PrintedOutcome {
  return {
    exitCode: printed.exitCode,
    stdout: placeholdersIn(printed.stdout),
    stderr: placeholdersIn(printed.stderr),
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
