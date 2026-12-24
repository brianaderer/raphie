import { comparisonOf } from "./comparison.ts";
import { NoResultsError, readResults } from "./results-folder.ts";

/**
 * `npm run smoke:compare -- <first results folder> <second results folder>`: prints two suite
 * runs side by side (src/evals/comparison.ts). It reads files only and calls nothing.
 */

const EXIT_OK = 0;
const EXIT_USAGE = 2;
const USAGE = "Usage: npm run smoke:compare -- <first results folder> <second results folder>";

function main([first, second, ...more]: string[]): number {
  if (first === undefined || second === undefined || more.length > 0) {
    console.error(USAGE);
    return EXIT_USAGE;
  }
  try {
    console.log(comparisonOf(readResults(first), readResults(second)));
    return EXIT_OK;
  } catch (error) {
    if (!(error instanceof NoResultsError)) throw error;
    console.error(error.message);
    return EXIT_USAGE;
  }
}

process.exitCode = main(process.argv.slice(2));
