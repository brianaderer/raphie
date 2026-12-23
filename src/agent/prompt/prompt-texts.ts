import { readFileSync } from "node:fs";

/**
 * Reads a fixed text or a layout from src/agent/prompts/. The folder is found beside this file's
 * own folder, so the same code reads src/agent/prompts/ when run from the source and
 * dist/agent/prompts/ when run from the compiled copy, which the build copies the texts into
 * (scripts/copy-non-typescript-files.js).
 */

const PROMPTS_FOLDER = new URL("../prompts/", import.meta.url);

export function readPromptText(fileName: string): string {
  return readFileSync(new URL(fileName, PROMPTS_FOLDER), "utf8");
}
