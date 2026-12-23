// Run by `npm start` before the program. `npm start` runs the compiled copy in dist/, which is
// only correct while it is at least as new as the source it was compiled from. This compiles
// when dist/ is missing or older than src/, so stale code is never run.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SOURCE_FOLDER = "src";
const COMPILED_ENTRY_FILE = join("dist", "cli.js");

function newestChangeUnder(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => statSync(join(entry.parentPath, entry.name)).mtimeMs)
    .reduce((newest, changed) => Math.max(newest, changed), 0);
}

function compiledCopyIsCurrent() {
  if (!existsSync(COMPILED_ENTRY_FILE)) return false;
  return statSync(COMPILED_ENTRY_FILE).mtimeMs >= newestChangeUnder(SOURCE_FOLDER);
}

if (!compiledCopyIsCurrent()) {
  console.error("Compiling: dist/ is missing or older than src/.");
  execFileSync("npm", ["run", "--silent", "build"], { stdio: "inherit" });
}
