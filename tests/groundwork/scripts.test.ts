import { spawnSync } from "node:child_process";
import { cpSync, existsSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { buildEmailPrompt } from "../../src/agent/prompt/email-prompt.ts";
import { CONFIDENCE_LINES, firstDraftState } from "../agent/prompt/email-states.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const PROJECT_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const COPIED = [
  "package.json",
  "tsconfig.json",
  "tsconfig.build.json",
  "vitest.config.ts",
  "src",
  "scripts",
];
// Each of these starts npm and the compiler, which takes seconds, not milliseconds.
const SCRIPT_TIMEOUT_MS = 60_000;

/** A copy of the project in a temporary folder, so these tests cannot disturb the real one. */
function copyOfTheProject(): string {
  const copy = createScratchFolder("scripts");
  for (const name of COPIED)
    cpSync(join(PROJECT_ROOT, name), join(copy, name), { recursive: true });
  symlinkSync(join(PROJECT_ROOT, "node_modules"), join(copy, "node_modules"));
  return copy;
}

function npm(folder: string, ...npmArguments: string[]) {
  return spawnSync("npm", npmArguments, { cwd: folder, encoding: "utf8" });
}

describe("the project's scripts", () => {
  let project: string;

  beforeEach(() => {
    project = copyOfTheProject();
  });

  afterEach(() => {
    removeScratchFolder(project);
  });

  test("the type check passes on the project as it is", { timeout: SCRIPT_TIMEOUT_MS }, () => {
    expect(npm(project, "run", "typecheck").status).toBe(0);
  });

  test("the type check fails when a file has a wrong type", { timeout: SCRIPT_TIMEOUT_MS }, () => {
    writeFileSync(join(project, "src", "wrong.ts"), 'export const count: number = "three";\n');
    const result = npm(project, "run", "typecheck");
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("wrong.ts");
  });

  test("npm start compiles first when there is no compiled copy", {
    timeout: SCRIPT_TIMEOUT_MS,
  }, () => {
    const result = npm(project, "start");
    expect(existsSync(join(project, "dist", "cli.js"))).toBe(true);
    expect(result.stderr).toContain("Usage: ");
  });

  test("npm start compiles again when the source is newer than the compiled copy", {
    timeout: SCRIPT_TIMEOUT_MS,
  }, () => {
    npm(project, "run", "build");
    writeFileSync(join(project, "src", "added-later.ts"), "export const addedLater = true;\n");
    npm(project, "start");
    expect(existsSync(join(project, "dist", "added-later.js"))).toBe(true);
  });

  test("the compiled copy builds the email prompt from the texts the build put beside it", {
    timeout: SCRIPT_TIMEOUT_MS,
  }, () => {
    expect(npm(project, "run", "build").status).toBe(0);
    rmSync(join(project, "src", "agent", "prompts"), { recursive: true });
    const compiled = promptFromTheCompiledCopy(project);
    expect(compiled.stderr).toBe("");
    expect(JSON.parse(compiled.stdout)).toEqual(
      buildEmailPrompt(firstDraftState(), CONFIDENCE_LINES),
    );
  });
});

/** Runs the compiled prompt builder in its own Node process, as npm start would load it. */
function promptFromTheCompiledCopy(project: string) {
  const script = [
    'import { buildEmailPrompt } from "./dist/agent/prompt/email-prompt.js";',
    `const state = ${JSON.stringify(firstDraftState())};`,
    `const lines = ${JSON.stringify(CONFIDENCE_LINES)};`,
    "process.stdout.write(JSON.stringify(buildEmailPrompt(state, lines)));",
  ].join("\n");
  return spawnSync("node", ["--input-type=module", "--eval", script], {
    cwd: project,
    encoding: "utf8",
  });
}
