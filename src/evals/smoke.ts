import {
  InvalidSettingError,
  loadEnvironmentFile,
  MalformedSecretError,
} from "../config/config.ts";
import { DatabaseStartUpError } from "../database/start-up-error.ts";
import { UnknownCaseError } from "./cases.ts";
import { EXIT_STOPPED, EXIT_USAGE, NotReadyError, runSmokeCommand } from "./smoke-command.ts";

/** `npm run smoke`: the smoke suite, from the command line (src/evals/smoke-command.ts). */

async function main(commandLine: string[]): Promise<number> {
  loadEnvironmentFile();
  try {
    return await runSmokeCommand(commandLine, process.env);
  } catch (error) {
    if (error instanceof DatabaseStartUpError) return said(error, EXIT_STOPPED);
    if (isThePersonsToFix(error)) return said(error, EXIT_USAGE);
    throw error;
  }
}

function isThePersonsToFix(error: unknown): error is Error {
  return (
    error instanceof NotReadyError ||
    error instanceof UnknownCaseError ||
    error instanceof InvalidSettingError ||
    error instanceof MalformedSecretError
  );
}

function said(error: Error, exitCode: number): number {
  console.error(error.message);
  return exitCode;
}

process.exitCode = await main(process.argv.slice(2));
