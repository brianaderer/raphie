import {
  type Command,
  type CommandContext,
  EXIT_FAILED,
  EXIT_USAGE_ERROR,
  UsageError,
} from "./cli/command.ts";
import { showEmail } from "./cli/show-email.ts";
import { showLog } from "./cli/show-log.ts";
import {
  checkedScenario,
  type ProgramArguments,
  SCENARIOS,
  STUB_FLAG,
  withoutStubFlag,
} from "./cli/stub-flag.ts";
import { testEndpoint } from "./cli/test-endpoint.ts";
import { testModel } from "./cli/test-model.ts";
import {
  InvalidSettingError,
  loadEnvironmentFile,
  MalformedSecretError,
  MissingSettingError,
  readSettings,
  type Settings,
} from "./config/config.ts";
import type { Database } from "./database/database.ts";
import { openDatabase } from "./database/open-database.ts";
import { RunNotFoundError } from "./database/recorder.ts";
import { DatabaseStartUpError } from "./database/start-up-error.ts";
import { type HelperStub, startHelperStub } from "./helper-stub/helper-stub.ts";

/** Every command the program has. A new command is added here and nowhere else. */
const COMMANDS: readonly Command[] = [testEndpoint, testModel, showLog, showEmail];

const COMMAND_NAMES = COMMANDS.map((command) => command.name);

async function main(programArguments: string[]): Promise<number> {
  try {
    return await runCommand(withoutStubFlag(programArguments, COMMAND_NAMES));
  } catch (error) {
    if (error instanceof DatabaseStartUpError) return refuseToRunWithoutTheDatabase(error);
    if (!isTheUsersToFix(error)) throw error;
    console.error(error.message);
    return EXIT_USAGE_ERROR;
  }
}

function refuseToRunWithoutTheDatabase(error: DatabaseStartUpError): number {
  console.error(error.message);
  return EXIT_FAILED;
}

function isTheUsersToFix(error: unknown): error is Error {
  return (
    error instanceof UsageError ||
    error instanceof InvalidSettingError ||
    error instanceof MalformedSecretError ||
    error instanceof MissingSettingError ||
    error instanceof RunNotFoundError
  );
}

async function runCommand({ stubScenario, commandLine }: ProgramArguments): Promise<number> {
  const [name, ...commandArguments] = commandLine;
  const command = COMMANDS.find((candidate) => candidate.name === name);
  if (!command) return refuseUnknownCommand(name);
  loadEnvironmentFile();
  const settings = readSettings(process.env);
  const stub =
    stubScenario === undefined ? undefined : await startHelperStub(checkedScenario(stubScenario));
  try {
    return await command.run(commandArguments, contextWith(settings, stub, stubScenario));
  } finally {
    await stub?.close();
  }
}

function contextWith(
  settings: Settings,
  stub: HelperStub | undefined,
  stubScenario: string | undefined,
): CommandContext {
  const context = {
    settings,
    environment: process.env,
    withDatabase: <Result>(work: (database: Database) => Promise<Result>) =>
      withOpenDatabase(settings, work),
  };
  // The flag wins over HELPER_URL for this run.
  return stub
    ? {
        ...context,
        settings: { ...settings, helperUrl: stub.url },
        helperStubScenario: stubScenario,
      }
    : context;
}

async function withOpenDatabase<Result>(
  settings: Settings,
  work: (database: Database) => Promise<Result>,
): Promise<Result> {
  const opened = await openDatabase(settings.database, settings.log.directory);
  try {
    return await work(opened.database);
  } finally {
    await opened.close();
  }
}

function refuseUnknownCommand(name: string | undefined): number {
  if (name !== undefined) console.error(`Unknown command: ${name}`);
  console.error(usage());
  return EXIT_USAGE_ERROR;
}

function usage(): string {
  const commandLines = COMMANDS.map((command) => `  ${command.usage}\n      ${command.summary}`);
  const flag = `  ${STUB_FLAG} [${SCENARIOS.join("|")}]\n      Answer for the helper endpoint from a stand-in on this machine.`;
  return [
    "Usage: npm run cli -- [flag] <command> [options]",
    ...commandLines,
    "Flag, before the command:",
    flag,
  ].join("\n");
}

process.exitCode = await main(process.argv.slice(2));
