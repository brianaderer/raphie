import {
  type Command,
  type CommandContext,
  EXIT_FAILED,
  EXIT_OK,
  EXIT_USAGE_ERROR,
  UsageError,
} from "./cli/command.ts";
import { showLog } from "./cli/show-log.ts";
import {
  checkedScenario,
  type ProgramArguments,
  STUB_FLAG,
  withoutStubFlag,
} from "./cli/stub-flag.ts";
import { testEndpoint } from "./cli/test-endpoint.ts";
import { testModel } from "./cli/test-model.ts";
import { writeEmailCommand } from "./cli/write-email.ts";
import {
  InvalidSettingError,
  loadEnvironmentFile,
  MalformedSecretError,
  MissingSettingError,
  readHelperStubScenario,
  readSettings,
  type Settings,
} from "./config/config.ts";
import type { Database } from "./database/database.ts";
import { openDatabase } from "./database/open-database.ts";
import { DatabaseStartUpError } from "./database/start-up-error.ts";
import { startHelperStandIn } from "./helper-stand-in/helper-stand-in.ts";
import { MODELLED_SCENARIO, SCENARIOS } from "./helper-stand-in/scenarios.ts";
import type { HelperStub } from "./helper-stub/helper-stub.ts";

/** Every command the program has. A new command is added here and nowhere else. */
const COMMANDS: readonly Command[] = [writeEmailCommand, testEndpoint, testModel, showLog];

/** What runs when no command is named: what a newcomer following README.md expects. */
const DEFAULT_COMMAND = writeEmailCommand;

/** Prints the usage. Kept apart from the commands, so it needs no settings to run. */
const HELP = { name: "help", usage: "help", summary: "Print this list and exit." };

const COMMAND_NAMES = [...COMMANDS.map((command) => command.name), HELP.name];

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
    error instanceof MissingSettingError
  );
}

async function runCommand(programArguments: ProgramArguments): Promise<number> {
  const [name = DEFAULT_COMMAND.name, ...commandArguments] = programArguments.commandLine;
  if (name === HELP.name) return printUsage();
  const command = COMMANDS.find((candidate) => candidate.name === name);
  if (!command) return refuseUnknownCommand(name);
  loadEnvironmentFile();
  const settings = readSettings(process.env);
  const stubScenario = programArguments.stubScenario ?? scenarioFor(command, settings);
  const stub =
    stubScenario === undefined
      ? undefined
      : await startHelperStandIn(checkedScenario(stubScenario), {
          settings,
          environment: process.env,
        });
  try {
    return await command.run(commandArguments, contextWith(settings, stub, stubScenario));
  } finally {
    await stub?.close();
  }
}

/**
 * The scenario the stand-in plays for a command that asks the helper, when the flag named none:
 * the one HELPER_STUB names; otherwise the modelled one, unless a person set an address of
 * their own in HELPER_URL (plans/06-helper-stub.md).
 */
function scenarioFor(command: Command, settings: Settings): string | undefined {
  if (!command.asksTheHelper) return undefined;
  const named = readHelperStubScenario(process.env, SCENARIOS);
  if (named !== undefined) return named;
  return settings.helperUrl === undefined ? MODELLED_SCENARIO : undefined;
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
  // The stand-in wins over HELPER_URL for this run.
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

function printUsage(): number {
  console.log(usage());
  return EXIT_OK;
}

function refuseUnknownCommand(name: string): number {
  console.error(`Unknown command: ${name}`);
  console.error(usage());
  return EXIT_USAGE_ERROR;
}

function usage(): string {
  const commandLines = [...COMMANDS, HELP].map(
    (command) => `  ${command.usage}\n      ${command.summary}`,
  );
  const flag = `  ${STUB_FLAG} [${SCENARIOS.join("|")}]\n      The scenario the tool's own stand-in helper plays for this run (unset: HELPER_STUB, or ${MODELLED_SCENARIO}).`;
  return [
    `Usage: npm run cli -- [flag] [command] [options]   (no command: ${DEFAULT_COMMAND.name})`,
    ...commandLines,
    "Flag, before the command:",
    flag,
  ].join("\n");
}

process.exitCode = await main(process.argv.slice(2));
