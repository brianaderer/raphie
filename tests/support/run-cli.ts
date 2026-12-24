import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createScratchFolder, removeScratchFolder } from "./scratch-folder.ts";

export const TSX = fileURLToPath(new URL("../../node_modules/.bin/tsx", import.meta.url));
const ENTRY_FILE = fileURLToPath(new URL("../../src/cli.ts", import.meta.url));

// A test that forgets to say where the helper or the model is must not reach one off this machine,
// least of all with a real key from the developer's environment. Port 9 answers nothing.
// The same holds for the database: a test that names none must not start the tool's own.
const NOWHERE_OFF_THIS_MACHINE = {
  HELPER_URL: "http://127.0.0.1:9/",
  OPENAI_BASE_URL: "http://127.0.0.1:9/",
  DATABASE_URL: "postgres://nobody@127.0.0.1:9/nowhere",
};

// The program reads `.env` from the folder it runs in and settings from its environment. A
// test's result must not depend on the developer's own, so the child runs in an empty folder
// and inherits none of the program's settings.
const PROGRAM_SETTING = /^(HELPER|OPENAI|LOG|DATABASE|SMOKE|GUARDS)_/;

function environmentWithoutTheProgramsSettings(): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([name]) => !PROGRAM_SETTING.test(name));
  return Object.fromEntries(inherited);
}

export interface CliResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

export interface CliRun {
  environment?: Record<string, string>;
  typedInput?: string;
}

/** Runs the program from source as a real child process, the way `npm run cli` does. */
export function runCli(commandLine: string[], run: CliRun = {}): Promise<CliResult> {
  return runEntry(ENTRY_FILE, commandLine, run);
}

/** Runs one of the project's entry scripts from source as a real child process, as its npm script does. */
export function runEntry(
  entryFile: string,
  commandLine: string[],
  run: CliRun = {},
): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const emptyFolder = createScratchFolder("cli");
    const child = spawn(TSX, [entryFile, ...commandLine], {
      cwd: emptyFolder,
      env: {
        ...environmentWithoutTheProgramsSettings(),
        ...NOWHERE_OFF_THIS_MACHINE,
        ...run.environment,
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (exitCode) => {
      removeScratchFolder(emptyFolder);
      resolve({ exitCode, stdout, stderr });
    });
    child.stdin.end(run.typedInput ?? "");
  });
}
