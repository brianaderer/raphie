import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { markdownOf } from "./markdown-report.ts";
import type { SuiteReport } from "./suite-report.ts";

/**
 * A suite run's results folder (plans/15-smoke-and-evals.md, Where results are written): one per
 * suite run, named by the time it started, holding report.md for a person and results.json for
 * comparing two runs. Git ignores the folder they are made in.
 */

export const REPORT_FILE = "report.md";
export const RESULTS_FILE = "results.json";

export interface ResultsFolder {
  report: string;
  results: string;
}

export class NoResultsError extends Error {
  constructor(path: string) {
    super(`There are no suite results at ${path}. Give the folder a smoke suite run wrote.`);
    this.name = "NoResultsError";
  }
}

export function writeResults(directory: string, report: SuiteReport): ResultsFolder {
  const folder = join(directory, report.suiteKey);
  mkdirSync(folder, { recursive: true });
  const written = { report: join(folder, REPORT_FILE), results: join(folder, RESULTS_FILE) };
  writeWhole(written.report, markdownOf(report));
  writeWhole(written.results, `${JSON.stringify(report, null, 2)}\n`);
  return written;
}

export function readResults(folder: string): SuiteReport {
  const path = join(folder, RESULTS_FILE);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    throw new NoResultsError(path);
  }
  return JSON.parse(text);
}

/** Written beside its place and moved into it, so a file is never seen half-written. */
function writeWhole(path: string, content: string): void {
  const partial = `${path}.partial`;
  writeFileSync(partial, content);
  renameSync(partial, path);
}
