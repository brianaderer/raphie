// Run by `npm run build` after the compiler. The compiler writes only what it compiles, so the
// files under src/ that are not TypeScript (the prompt texts under src/agent/prompts/) would be
// missing from the compiled copy, and the code that reads them beside itself would fail there.
// This copies each of them to the same place under dist/.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const SOURCE_FOLDER = "src";
const COMPILED_FOLDER = "dist";
const TYPESCRIPT_FILE = /\.ts$/;

const files = readdirSync(SOURCE_FOLDER, { recursive: true, withFileTypes: true }).filter(
  (entry) => entry.isFile() && !TYPESCRIPT_FILE.test(entry.name),
);
for (const file of files) {
  const from = join(file.parentPath, file.name);
  const to = join(COMPILED_FOLDER, relative(SOURCE_FOLDER, from));
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}
