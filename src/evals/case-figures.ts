import { aggregateOf, figuresOf } from "./aggregate.ts";
import type { CaseFigures, PassReport } from "./suite-report.ts";

/**
 * A case's figures over its passes (plans/15-smoke-and-evals.md, The aggregate per case): the
 * shares and score figures of src/evals/aggregate.ts, and beside them the share of passes that
 * passed, the share with three paragraphs, each check's share, how often each guard rejected,
 * and the median time of a pass.
 */

const PARAGRAPHS_WANTED = 3;

export function caseFiguresOf(passes: readonly PassReport[]): CaseFigures {
  const outcomes = passes.map((pass) => ({
    draftsPassed: pass.drafts.map((draft) => draft.passed),
    scores: pass.scores,
  }));
  return {
    ...aggregateOf(outcomes),
    passShare: shareOf(passes, (pass) => pass.passed),
    threeParagraphShare: shareOf(passes, (pass) => pass.paragraphCount === PARAGRAPHS_WANTED),
    checkShares: checkSharesOf(passes),
    guardRejections: guardRejectionsOf(passes),
    medianDurationMs: figuresOf(passes.map((pass) => pass.durationMs)).median,
  };
}

function shareOf(passes: readonly PassReport[], counts: (pass: PassReport) => boolean): number {
  return passes.filter(counts).length / passes.length;
}

function checkSharesOf(passes: readonly PassReport[]): Record<string, number> {
  const results = passes.flatMap((pass) => pass.checks);
  const names = [...new Set(results.map((result) => result.name))];
  return Object.fromEntries(
    names.map((name) => {
      const ofThisCheck = results.filter((result) => result.name === name);
      return [name, ofThisCheck.filter((result) => result.passed).length / ofThisCheck.length];
    }),
  );
}

function guardRejectionsOf(passes: readonly PassReport[]): Record<string, number> {
  const rejections: Record<string, number> = {};
  const verdicts = passes.flatMap((pass) => pass.drafts.flatMap((draft) => draft.verdicts));
  for (const verdict of verdicts) {
    rejections[verdict.condition] = (rejections[verdict.condition] ?? 0) + (verdict.passed ? 0 : 1);
  }
  return rejections;
}
