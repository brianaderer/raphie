import { describe, expect, test } from "vitest";
import {
  aggregateOf,
  figuresOf,
  NoValuesError,
  type RunOutcome,
} from "../../src/evals/aggregate.ts";

const PASSED = true;
const REJECTED = false;

function run(draftsPassed: boolean[], scores: Record<string, number> = {}): RunOutcome {
  return { draftsPassed, scores };
}

describe("the figures of a score over a known list of values", () => {
  test("give the median, the lowest, the highest and the interquartile range of an odd count", () => {
    expect(figuresOf([9, 1, 5, 3, 7, 2, 8, 4, 6])).toEqual({
      median: 5,
      lowest: 1,
      highest: 9,
      interquartileRange: 4,
    });
  });

  test("interpolate between the two middle values of an even count", () => {
    // Quartiles at positions 0.75 and 2.25 of the sorted list: 1.75 and 3.25.
    expect(figuresOf([4, 2, 1, 3])).toEqual({
      median: 2.5,
      lowest: 1,
      highest: 4,
      interquartileRange: 1.5,
    });
  });

  test("of a single value are that value, with no spread", () => {
    expect(figuresOf([0.42])).toEqual({
      median: 0.42,
      lowest: 0.42,
      highest: 0.42,
      interquartileRange: 0,
    });
  });

  test("are refused for no values at all, rather than given as zero", () => {
    expect(() => figuresOf([])).toThrow(NoValuesError);
  });
});

describe("the aggregate of a case's runs", () => {
  test("counts a run whose second draft passed as not passing at the first draft", () => {
    const aggregate = aggregateOf([run([PASSED]), run([REJECTED, PASSED])]);
    expect(aggregate.firstDraftPassShare).toBe(0.5);
    expect(aggregate.emailShare).toBe(1);
  });

  test("counts a run with every draft rejected, or no draft at all, as producing no email", () => {
    const aggregate = aggregateOf([
      run([PASSED]),
      run([REJECTED, REJECTED, REJECTED]),
      run([]),
      run([REJECTED, PASSED]),
    ]);
    expect(aggregate.runs).toBe(4);
    expect(aggregate.emailShare).toBe(0.5);
    expect(aggregate.firstDraftPassShare).toBe(0.25);
  });

  test("counts a run with no scores in the shares and not in any score's figures", () => {
    const aggregate = aggregateOf([
      run([PASSED], { toneAlignment: 0.25 }),
      run([PASSED], { toneAlignment: 0.75 }),
      run([PASSED]),
    ]);
    expect(aggregate.emailShare).toBe(1);
    expect(aggregate.firstDraftPassShare).toBe(1);
    expect(aggregate.scores.toneAlignment).toEqual({
      median: 0.5,
      lowest: 0.25,
      highest: 0.75,
      interquartileRange: 0.25,
    });
  });

  test("gives each score its own figures, over the runs that have it", () => {
    const aggregate = aggregateOf([
      run([PASSED], { toneAlignment: 0.2, inputOutputCorrelation: 0.6 }),
      run([PASSED], { inputOutputCorrelation: 0.8 }),
    ]);
    expect(aggregate.scores.toneAlignment?.median).toBe(0.2);
    expect(aggregate.scores.inputOutputCorrelation?.median).toBeCloseTo(0.7, 12);
  });

  test("is refused for no runs at all, since no share can be given", () => {
    expect(() => aggregateOf([])).toThrow(NoValuesError);
  });
});
