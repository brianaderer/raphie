import { cpSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createScratchFolder } from "./scratch-folder.ts";

const PROJECT_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const COPIED = [
  "package.json",
  "tsconfig.json",
  "tsconfig.build.json",
  "vitest.config.ts",
  "src",
  "scripts",
];

/**
 * A copy of the project's code, settings and scripts in a temporary folder, sharing the real
 * node_modules, so a test that runs an npm script cannot disturb the real project. It holds no
 * tests unless `extra` names folders, given from the project root, to copy as well.
 */
export function copyOfTheProject(extra: string[] = []): string {
  const copy = createScratchFolder("scripts");
  for (const name of [...COPIED, ...extra])
    cpSync(join(PROJECT_ROOT, name), join(copy, name), { recursive: true });
  symlinkSync(join(PROJECT_ROOT, "node_modules"), join(copy, "node_modules"));
  return copy;
}
