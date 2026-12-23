import { readFileSync } from "node:fs";

/** The events in a log file, one parsed JSON object per line, in the order they were written. */
export function logLinesIn(filePath: string): Record<string, unknown>[] {
  return readFileSync(filePath, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
}
