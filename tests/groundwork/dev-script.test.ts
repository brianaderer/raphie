import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { copyOfTheProject } from "../support/project-copy.ts";
import { removeScratchFolder } from "../support/scratch-folder.ts";

// npm, the test tool, the compiler and a Postgres all start in each test: seconds each, more
// on a busy machine. Every wait below ends as soon as its output appears.
const DEV_SCRIPT_TIMEOUT_MS = 180_000;
const WAIT_FOR_OUTPUT_MS = 60_000;
const WAIT_FOR_STOP_MS = 30_000;

const WATCHED_SOURCE = join("src", "watched.ts");
const WATCHED_PROMPT = join("src", "watched.md");
const WATCHED_TEST = join("tests", "watched.test.ts");
const A_PASSING_RUN = "Tests  1 passed (1)";
const A_FAILING_RUN = "Tests  1 failed (1)";
const THE_TESTS_ARE_WATCHING = "Waiting for file changes...";
const A_CLEAN_TYPE_CHECK = "Found 0 errors. Watching for file changes.";
const A_TYPE_ERROR = "Found 1 error. Watching for file changes.";

// The group was started by this test, as this user, so neither code can mean a lack of
// permission: macOS answers EPERM, not ESRCH, for a group whose processes have all exited.
const GROUP_HAS_GONE = ["ESRCH", "EPERM"];

// The test tool colours its lines where colour is switched on, as it is on GitHub's machines,
// and the codes fall inside the very lines waited for.
// biome-ignore lint/suspicious/noControlCharactersInRegex: the escape character opens every colour code
const COLOUR_CODE = /\u001b\[[0-9;]*m/g;

/** `npm run dev`, started in its own process group so that it can be stopped whole, as Ctrl-C does. */
class DevScript {
  private output = "";
  private readonly child: ChildProcess;
  private readonly exited: Promise<void>;

  constructor(project: string) {
    // The scratch TMPDIR puts the tests' Postgres folder inside the copy, so its process can be
    // told apart from every other Postgres on the machine.
    this.child = spawn("npm", ["run", "dev"], {
      cwd: project,
      detached: true,
      env: { ...process.env, TMPDIR: join(project, "tmp") },
    });
    this.child.stdout?.on("data", (chunk) => {
      this.output += chunk;
    });
    this.child.stderr?.on("data", (chunk) => {
      this.output += chunk;
    });
    this.exited = new Promise((resolve) => this.child.on("exit", () => resolve()));
  }

  /** Resolves once `text` has appeared; fails if the script exits or the wait runs out first. */
  async waitFor(text: string): Promise<void> {
    const deadline = Date.now() + WAIT_FOR_OUTPUT_MS;
    while (!this.shown().includes(text)) {
      if (this.child.exitCode !== null || this.child.signalCode !== null)
        throw new Error(`npm run dev exited before "${text}" appeared:\n${this.shown()}`);
      if (Date.now() > deadline)
        throw new Error(`"${text}" did not appear in time:\n${this.shown()}`);
      await pause(200);
    }
  }

  /** What the script has printed so far, as a person reads it: without the colour codes. */
  private shown(): string {
    return this.output.replace(COLOUR_CODE, "");
  }

  /** Sends Ctrl-C to the whole group, as a terminal does, and waits for npm to exit. */
  async interrupt(): Promise<void> {
    if (this.child.exitCode !== null || this.child.signalCode !== null) return;
    this.signalTheGroup("SIGINT");
    await Promise.race([this.exited, pause(WAIT_FOR_STOP_MS)]);
  }

  /** Sends SIGINT to npm alone, as an editor or task runner that stops a script does. */
  async interruptNpmAlone(): Promise<void> {
    this.child.kill("SIGINT");
    await Promise.race([this.exited, pause(WAIT_FOR_STOP_MS)]);
  }

  /** Ends anything of the group that is still running, and waits until none of it is left. */
  async killTheGroup(): Promise<void> {
    this.signalTheGroup("SIGKILL");
    const deadline = Date.now() + WAIT_FOR_STOP_MS;
    while (this.groupIsRunning()) {
      if (Date.now() > deadline) throw new Error("npm run dev's processes did not stop in time");
      await pause(200);
    }
  }

  private groupIsRunning(): boolean {
    try {
      process.kill(-(this.child.pid as number), 0);
      return true;
    } catch (error) {
      if (GROUP_HAS_GONE.includes((error as NodeJS.ErrnoException).code ?? "")) return false;
      throw error;
    }
  }

  private signalTheGroup(signal: NodeJS.Signals): void {
    try {
      process.kill(-(this.child.pid as number), signal);
    } catch (error) {
      if (!GROUP_HAS_GONE.includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
    }
  }
}

describe("npm run dev", () => {
  let project: string;
  let dev: DevScript;

  beforeEach(() => {
    project = copyOfTheProject(["tests/support"]);
    mkdirSync(join(project, "tmp"));
    writeFileSync(join(project, WATCHED_SOURCE), "export const answer: number = 1;\n");
    writeFileSync(join(project, WATCHED_PROMPT), "one\n");
    writeFileSync(join(project, WATCHED_TEST), watchedTest());
    dev = new DevScript(project);
  });

  afterEach(async () => {
    // A Postgres killed outright leaves its shared memory behind, and the machine has room for
    // only a few dozen such segments, so the kill waits until the Postgres has stopped itself.
    await dev.interrupt();
    await waitUntilNoPostgresIn(project);
    await dev.killTheGroup();
    removeScratchFolder(project);
  });

  test("runs the tests again when a source file is saved", {
    timeout: DEV_SCRIPT_TIMEOUT_MS,
  }, async () => {
    await dev.waitFor(A_PASSING_RUN);
    writeFileSync(join(project, WATCHED_SOURCE), "export const answer: number = 2;\n");
    await dev.waitFor(A_FAILING_RUN);
  });

  // The program reads its prompts from Markdown files at run time, so no import leads the test
  // tool from a test to a prompt; it must be told to re-run when one is saved.
  test("runs the tests again when a prompt's Markdown file is saved", {
    timeout: DEV_SCRIPT_TIMEOUT_MS,
  }, async () => {
    await dev.waitFor(THE_TESTS_ARE_WATCHING);
    writeFileSync(join(project, WATCHED_PROMPT), "two\n");
    await dev.waitFor(A_FAILING_RUN);
  });

  test("checks the types again when a source file is saved", {
    timeout: DEV_SCRIPT_TIMEOUT_MS,
  }, async () => {
    await dev.waitFor(THE_TESTS_ARE_WATCHING);
    await dev.waitFor(A_CLEAN_TYPE_CHECK);
    writeFileSync(join(project, WATCHED_SOURCE), 'export const answer: number = "one";\n');
    await dev.waitFor(A_TYPE_ERROR);
  });

  // Ctrl-C in a terminal reaches every process in the group, the tests' Postgres included, so
  // stopping npm alone is the harder case: the stop must be passed down to the test tool.
  test("stopping npm alone stops the tests' Postgres too", {
    timeout: DEV_SCRIPT_TIMEOUT_MS,
  }, async () => {
    await dev.waitFor(THE_TESTS_ARE_WATCHING);
    expect(postgresesIn(project)).not.toHaveLength(0);
    await dev.interruptNpmAlone();
    await waitUntilNoPostgresIn(project);
    expect(postgresesIn(project)).toHaveLength(0);
  });
});

function watchedTest(): string {
  return [
    'import { readFileSync } from "node:fs";',
    'import { expect, test } from "vitest";',
    'import { answer } from "../src/watched.ts";',
    'test("the answer is one", () => {',
    "  expect(answer).toBe(1);",
    '  expect(readFileSync("src/watched.md", "utf8")).toBe("one\\n");',
    "});",
    "",
  ].join("\n");
}

/** The Postgres server processes whose data folder is inside `folder`. */
function postgresesIn(folder: string): string[] {
  try {
    const listing = execFileSync("pgrep", ["-f", `postgres -D ${folder}`], { encoding: "utf8" });
    return listing.split("\n").filter(Boolean);
  } catch {
    return []; // pgrep exits 1 when nothing matches
  }
}

async function waitUntilNoPostgresIn(folder: string): Promise<void> {
  const deadline = Date.now() + WAIT_FOR_STOP_MS;
  while (postgresesIn(folder).length > 0 && Date.now() < deadline) await pause(200);
}

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
