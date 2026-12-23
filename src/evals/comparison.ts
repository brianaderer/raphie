import type { ScoreFigures } from "./aggregate.ts";
import type { CaseFigures, SuiteReport } from "./suite-report.ts";

/**
 * Two suite runs side by side, for grading one version of the prompt against another: per case,
 * the shares, then each score's median and spread (its interquartile range) in the first run and
 * in the second. A case or score only one run has is shown with a dash for the other.
 */

const NOT_IN_THIS_RUN = "–";
const FIGURE_DECIMALS = 3;
const SHARES: readonly [string, keyof CaseFigures][] = [
  ["produced an email", "emailShare"],
  ["first draft passed the guards", "firstDraftPassShare"],
  ["three paragraphs", "threeParagraphShare"],
  ["passed every check", "passShare"],
];

export function comparisonOf(before: SuiteReport, after: SuiteReport): string {
  const names = [...new Set([...before.cases, ...after.cases].map((each) => each.name))];
  return [
    `# Smoke suite runs compared`,
    "",
    `First: ${before.suiteKey} (commit ${before.commit})`,
    `Second: ${after.suiteKey} (commit ${after.commit})`,
    "",
    ...names.flatMap((name) =>
      caseComparisonOf(name, figuresOf(before, name), figuresOf(after, name)),
    ),
  ].join("\n");
}

function figuresOf(report: SuiteReport, name: string): CaseFigures | undefined {
  return report.cases.find((each) => each.name === name)?.aggregate;
}

function caseComparisonOf(name: string, before?: CaseFigures, after?: CaseFigures): string[] {
  const shareRows = SHARES.map(([label, key]) => [
    `passes: ${label}`,
    share(before, key),
    share(after, key),
  ]);
  const scoreNames = [
    ...new Set([...Object.keys(before?.scores ?? {}), ...Object.keys(after?.scores ?? {})]),
  ];
  const scoreRows = scoreNames.map((score) => [
    score,
    ...pairOf(before?.scores[score]),
    ...pairOf(after?.scores[score]),
  ]);
  return [
    `## ${name}`,
    "",
    `Passes: ${before?.runs ?? 0} in the first, ${after?.runs ?? 0} in the second.`,
    "",
    ...tableOf(["Share", "First", "Second"], shareRows),
    "",
    ...tableOf(
      ["Score", "First median", "First spread", "Second median", "Second spread"],
      scoreRows,
    ),
    "",
  ];
}

function share(figures: CaseFigures | undefined, key: keyof CaseFigures): string {
  const value = figures?.[key];
  return typeof value === "number" ? `${Math.round(value * 100)}%` : NOT_IN_THIS_RUN;
}

function pairOf(figures: ScoreFigures | undefined): string[] {
  if (figures === undefined) return [NOT_IN_THIS_RUN, NOT_IN_THIS_RUN];
  return [
    figures.median.toFixed(FIGURE_DECIMALS),
    figures.interquartileRange.toFixed(FIGURE_DECIMALS),
  ];
}

function tableOf(headings: readonly string[], rows: readonly (readonly string[])[]): string[] {
  const line = (cells: readonly string[]) => `| ${cells.join(" | ")} |`;
  return [line(headings), line(headings.map(() => "---")), ...rows.map(line)];
}
