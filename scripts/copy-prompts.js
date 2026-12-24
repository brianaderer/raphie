// Run by `npm run build` after the compiler. The compiler emits only JavaScript, and the agent
// reads its prompts from files beside its code, so the prompts are copied into dist/ as they are.
import { cpSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const SOURCE_FOLDER = "src";
const COMPILED_FOLDER = "dist";
const PROMPTS_FOLDER = "prompts";

const promptFolders = readdirSync(SOURCE_FOLDER, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name === PROMPTS_FOLDER)
  .map((entry) => join(entry.parentPath, entry.name));

for (const folder of promptFolders) {
  const target = join(COMPILED_FOLDER, relative(SOURCE_FOLDER, folder));
  cpSync(folder, target, { recursive: true });
}
