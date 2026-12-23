/**
 * The aggregate of one case's runs, over which a suite run is read against its baseline
 * (plans/15-smoke-and-evals.md, Data model): the shares, and each score's middle and spread.
 */

/** What the aggregate needs of one run. */
export interface RunOutcome {
  /** The guards' verdict on each draft, in the order written: true when it passed. */
  draftsPassed: readonly boolean[];
  /** Each score the run has, by its name. Empty when no score could be computed. */
  scores: Readonly<Record<string, number>>;
}

export interface ScoreFigures {
  median: number;
  lowest: number;
  highest: number;
  /** The upper quartile less the lower: how far apart the middle half of the runs lie. */
  interquartileRange: number;
}

export interface CaseAggregate {
  runs: number;
  /** Between 0 and 1: the runs in which some draft passed the guards. */
  emailShare: number;
  /** Between 0 and 1: the runs whose first draft passed the guards. */
  firstDraftPassShare: number;
  /** Each score's figures, over only the runs that have it. */
  scores: Record<string, ScoreFigures>;
}

/** Nothing to aggregate: a share or a median of nothing is not zero, it is not there. */
export class NoValuesError extends Error {
  constructor(what: string) {
    super(`There are no ${what} to give figures for.`);
    this.name = "NoValuesError";
  }
}

const LOWER_QUARTILE = 0.25;
const MIDDLE = 0.5;
const UPPER_QUARTILE = 0.75;

export function aggregateOf(runs: readonly RunOutcome[]): CaseAggregate {
  if (runs.length === 0) throw new NoValuesError("runs");
  return {
    runs: runs.length,
    emailShare: shareOf(runs, (run) => run.draftsPassed.includes(true)),
    firstDraftPassShare: shareOf(runs, (run) => run.draftsPassed[0] === true),
    scores: scoreFiguresOf(runs),
  };
}

export function figuresOf(values: readonly number[]): ScoreFigures {
  if (values.length === 0) throw new NoValuesError("values");
  const sorted = [...values].sort((smaller, larger) => smaller - larger);
  return {
    median: quantileOf(sorted, MIDDLE),
    lowest: sorted[0] ?? Number.NaN,
    highest: sorted.at(-1) ?? Number.NaN,
    interquartileRange: quantileOf(sorted, UPPER_QUARTILE) - quantileOf(sorted, LOWER_QUARTILE),
  };
}

function shareOf(runs: readonly RunOutcome[], counts: (run: RunOutcome) => boolean): number {
  return runs.filter(counts).length / runs.length;
}

function scoreFiguresOf(runs: readonly RunOutcome[]): Record<string, ScoreFigures> {
  const valuesByScore = new Map<string, number[]>();
  for (const [name, value] of runs.flatMap((run) => Object.entries(run.scores))) {
    valuesByScore.set(name, [...(valuesByScore.get(name) ?? []), value]);
  }
  return Object.fromEntries([...valuesByScore].map(([name, values]) => [name, figuresOf(values)]));
}

// Linear interpolation between the two nearest ranks, the method most statistics tools use by
// default, so the figures match what a person gets from a spreadsheet over the same values.
function quantileOf(sorted: readonly number[], fraction: number): number {
  const position = (sorted.length - 1) * fraction;
  const below = sorted[Math.floor(position)] ?? Number.NaN;
  const above = sorted[Math.ceil(position)] ?? Number.NaN;
  return below + (above - below) * (position - Math.floor(position));
}
