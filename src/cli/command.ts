import { type ParseArgsConfig, parseArgs } from "node:util";
import { CheckpointNotFoundError } from "../agent/checkpointed-run.ts";
import type { Environment, Settings } from "../config/config.ts";
import {
  InvalidSettingError,
  MalformedSecretError,
  MissingSettingError,
} from "../config/config.ts";
import type { Database } from "../database/database.ts";
import { RunKeyTakenError, RunNotFoundError } from "../database/recorder.ts";

/** The command was written wrong: unknown command, missing argument, body that is not JSON. */
export const EXIT_USAGE_ERROR = 2;
/** The command was understood and what it tried did not succeed. */
export const EXIT_FAILED = 1;
export const EXIT_OK = 0;

/** What the person wrote or set wrong, said back to them. */
export class UsageError extends Error {}

/**
 * An error the person can put right: a command written wrong, a setting wrong or missing, a run
 * key or checkpoint id that names nothing, a new run given a key a run already has. It is said
 * back as its message alone, with exit 2.
 */
export function isForThePersonToFix(error: unknown): error is Error {
  return (
    error instanceof UsageError ||
    error instanceof InvalidSettingError ||
    error instanceof MalformedSecretError ||
    error instanceof MissingSettingError ||
    error instanceof RunNotFoundError ||
    error instanceof RunKeyTakenError ||
    error instanceof CheckpointNotFoundError
  );
}

/** What the program worked out before the command runs. */
export interface CommandContext {
  settings: Settings;
  /** The process's environment with the environment file loaded, for settings read only when needed. */
  environment: Environment;
  /** The scenario the helper's stand-in is playing, when the stand-in is answering for the helper. */
  helperStubScenario?: string;
  /**
   * Opens the database (bringing it up and up to date first), does the work with it, and lets
   * it go. Only a command that uses the database calls it, so no other command waits for it.
   */
  withDatabase<Result>(work: (database: Database) => Promise<Result>): Promise<Result>;
}

/** Said before the helper is asked, so that no one mistakes the stand-in's answer for another address's. */
export function standInLine(scenario: string): string {
  return `The helper's stand-in is answering, playing "${scenario}".`;
}

export interface Command {
  name: string;
  /** How the command is written, shown in the usage. */
  usage: string;
  /** One line on what it does, shown in the usage. */
  summary: string;
  /** Set on a command that asks the helper, so the helper's stand-in is started for it. */
  asksTheHelper?: true;
  /** Runs the command and answers with the program's exit code. */
  run(commandArguments: string[], context: CommandContext): Promise<number>;
}

/** Where the helper is for this run: the stand-in's address, or the one a person set. */
export function helperUrlOf(context: CommandContext): string {
  const { helperUrl } = context.settings;
  if (helperUrl === undefined) throw new Error("This command was started with no helper to ask.");
  return helperUrl;
}

/**
 * A command's arguments, split into its options and the rest. An option the command does not
 * have is the person's mistake, so it is said back to them and not thrown as a program error.
 */
export function parsedArguments<const Options extends NonNullable<ParseArgsConfig["options"]>>(
  commandArguments: string[],
  options: Options,
) {
  try {
    return parseArgs({ args: commandArguments, options, allowPositionals: true });
  } catch (error) {
    if (isParseArgsError(error)) throw new UsageError(error.message);
    throw error;
  }
}

function isParseArgsError(error: unknown): error is Error {
  return error instanceof Error && String(Object(error).code).startsWith("ERR_PARSE_ARGS");
}
