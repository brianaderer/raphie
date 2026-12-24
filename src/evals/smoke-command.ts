import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  type Environment,
  MissingSettingError,
  readModelName,
  readOpenAiKey,
  readSettings,
  readSmokeSettings,
  readSpendingLimit,
  type Settings,
} from "../config/config.ts";
import { openDatabase } from "../database/open-database.ts";
import {
  OPENAI_EMBEDDING_MODEL_SETTING,
  OPENAI_WRITING_MODELS,
  type OpenAiProvider,
} from "../model/providers/openai.ts";
import { chosenCases, readCases, type SmokeCase } from "./cases.ts";
import { writeResults } from "./results-folder.ts";
import { passPartsFrom, providerFrom } from "./smoke-parts.ts";
import { modelsWithoutAPrice, SpendingLimit } from "./spending.ts";
import { runSuite, type SuiteOutcome } from "./suite.ts";
import type { PassReport, SuiteReport } from "./suite-report.ts";

/**
 * The smoke command (plans/15-smoke-and-evals.md, The command): runs the real email graph a set
 * number of passes over the cases chosen, against the live model and the tool's own stand-in
 * helper playing each case's named answer, scores every email, and writes the results folder. It is never run by `npm test`.
 *
 *   npm run smoke -- [--cases <name,...>] [--passes <n>] [--limit-usd <dollars>]
 *
 * Exit codes: 0 when the suite ran, whatever it found; 1 when a stop ended it early; 2 when the
 * command or a setting is written wrong, or a setting it needs is missing.
 */

export const EXIT_RAN = 0;
export const EXIT_STOPPED = 1;
export const EXIT_USAGE = 2;

const OPTIONS = {
  cases: { type: "string" },
  passes: { type: "string" },
  "limit-usd": { type: "string" },
} as const;
const PASSES_OPTION = "--passes";
const LIMIT_OPTION = "--limit-usd";
const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));

/** What the person wrote or set wrong, or left out, said back to them. */
export class NotReadyError extends Error {}

interface Readied {
  settings: Settings;
  environment: Environment;
  cases: SmokeCase[];
  passesPerCase: number;
  provider: OpenAiProvider;
  spending: SpendingLimit;
  resultsDirectory: string;
}

export async function runSmokeCommand(
  commandLine: string[],
  environment: Environment,
): Promise<number> {
  const readied = readiedFrom(commandLine, environment);
  const startedAt = new Date();
  const opened = await openDatabase(readied.settings.database, readied.settings.log.directory);
  let outcome: SuiteOutcome;
  try {
    const parts = await passPartsFrom({ ...readied, database: opened.database });
    outcome = await runSuite(readied, { ...parts, spending: readied.spending, onPass: printPass });
  } finally {
    await opened.close();
  }
  const folder = writeResults(readied.resultsDirectory, reportOf(readied, startedAt, outcome));
  console.log(`Report: ${folder.report}`);
  console.log(`Results for comparing: ${folder.results}`);
  if (outcome.stop !== undefined) console.error(outcome.stop);
  return outcome.stop === undefined ? EXIT_RAN : EXIT_STOPPED;
}

/** Everything the suite needs, or one refusal naming everything that is missing, before any call. */
function readiedFrom(commandLine: string[], environment: Environment): Readied {
  const options = optionsOf(commandLine);
  const settings = readSettings(environment);
  const smoke = readSmokeSettings(environment);
  const missing: string[] = [];
  const apiKey = keyOrMissing(environment, missing);
  const limitUsd = readSpendingLimit(options["limit-usd"], LIMIT_OPTION) ?? smoke.limitUsd;
  if (limitUsd === undefined) {
    missing.push(
      `No spending limit is set: give ${LIMIT_OPTION} <dollars>, or set SMOKE_LIMIT_USD in .env.`,
    );
  }
  const embeddingModel = readModelName(environment, OPENAI_EMBEDDING_MODEL_SETTING);
  const unpriced = modelsWithoutAPrice(smoke.prices, [...OPENAI_WRITING_MODELS, embeddingModel]);
  if (unpriced.length > 0) {
    missing.push(
      `SMOKE_PRICES has no price for ${unpriced.join(", ")}. Set each model's dollars per million tokens from OpenAI's pricing page, as model=input/output.`,
    );
  }
  if (missing.length > 0) throw new NotReadyError(missing.join("\n"));
  const provider = providerFrom(environment, { apiKey, embeddingModel });
  return {
    settings,
    environment,
    cases: chosenCases(
      readCases(smoke.casesDirectory),
      options.cases?.split(",").map((name) => name.trim()),
    ),
    passesPerCase: passesOf(options.passes, smoke.passesPerCase),
    provider,
    spending: new SpendingLimit(limitUsd ?? 0, smoke.prices),
    resultsDirectory: smoke.resultsDirectory,
  };
}

function optionsOf(commandLine: string[]) {
  try {
    return parseArgs({ args: commandLine, options: OPTIONS, allowPositionals: false }).values;
  } catch (error) {
    throw new NotReadyError(error instanceof Error ? error.message : String(error));
  }
}

function keyOrMissing(environment: Environment, missing: string[]): string {
  try {
    return readOpenAiKey(environment);
  } catch (error) {
    if (!(error instanceof MissingSettingError)) throw error;
    missing.push(error.message);
    return "";
  }
}

const WHOLE_NUMBER_ABOVE_ZERO = /^[1-9]\d*$/;

function passesOf(given: string | undefined, fallback: number): number {
  if (given === undefined) return fallback;
  if (!WHOLE_NUMBER_ABOVE_ZERO.test(given)) {
    throw new NotReadyError(
      `${PASSES_OPTION} is "${given}", but it must be a whole number above zero.`,
    );
  }
  return Number(given);
}

function reportOf(readied: Readied, startedAt: Date, outcome: SuiteOutcome): SuiteReport {
  return {
    suiteKey: startedAt.toISOString().replaceAll(":", "-"),
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    commit: commitOfTheCode(),
    passesPerCase: readied.passesPerCase,
    limitUsd: readied.spending.limitUsd,
    maxDrafts: readied.settings.maxDrafts,
    models: {
      writing: [...readied.provider.models],
      embedding: [...readied.provider.embeddingModels],
    },
    ...outcome,
  };
}

/** The commit the suite ran on, so two suite runs can be told apart; or why it is not known. */
function commitOfTheCode(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPOSITORY, encoding: "utf8" }).trim();
  } catch (error) {
    return `not known: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`;
  }
}

function printPass(smokeCase: SmokeCase, pass: PassReport): void {
  const result = pass.passed ? "passed" : `failed${pass.failure ? `: ${pass.failure}` : ""}`;
  const paragraphs = pass.paragraphCount === undefined ? "" : `, ${pass.paragraphCount} paragraphs`;
  console.log(
    `${smokeCase.name}, pass ${pass.pass}: ${result} (${pass.drafts.length} drafts${paragraphs}, ${(pass.durationMs / 1000).toFixed(1)} s)`,
  );
}
