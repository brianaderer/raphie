import type { HelperAnswer } from "../agent/email-state.ts";
import type { ScoreFigures } from "./aggregate.ts";
import { dollars } from "./spending.ts";
import type {
  CaseFigures,
  CaseReport,
  DraftReport,
  PassReport,
  SuiteReport,
  Usage,
} from "./suite-report.ts";

/**
 * A suite run laid out for a person who has not read the code (plans/15-smoke-and-evals.md,
 * Where results are written): what ran, then every email by case and pass with the brief's
 * sample beside it, then each case's figures, then the totals. Layout only; every figure is
 * worked out elsewhere.
 */

export function markdownOf(report: SuiteReport): string {
  return [
    ...headerOf(report),
    ...report.cases.flatMap(emailsOfCase),
    "## Figures per case",
    "",
    ...report.cases.flatMap(figuresOfCase),
    ...totalsOf(report.totals),
  ].join("\n");
}

function headerOf(report: SuiteReport): string[] {
  const rows: [string, string][] = [
    ["Started", report.startedAt],
    ["Finished", report.finishedAt],
    ["Commit", report.commit],
    ["Cases", report.cases.map((each) => each.name).join(", ")],
    ["Passes per case", String(report.passesPerCase)],
    ["Spending limit", dollars(report.limitUsd)],
    ["Most drafts per email", String(report.maxDrafts)],
    ["Writing model", report.models.writing.join(", ")],
    ["Embedding model", report.models.embedding.join(", ")],
    ["Helper", report.helperUrl],
  ];
  const stop = report.stop === undefined ? [] : [`**Stopped early.** ${report.stop}`, ""];
  return [`# Smoke suite run ${report.suiteKey}`, "", ...tableOf(["", ""], rows), "", ...stop];
}

function emailsOfCase(smokeCase: CaseReport): string[] {
  const { inputs } = smokeCase;
  return [
    `## ${smokeCase.name}`,
    "",
    smokeCase.why,
    "",
    `Inputs: ${inputs.recipientName}; ${inputs.companyName}; "${inputs.companyDescription}"; ${inputs.tone}.`,
    "",
    ...helperOfCase(smokeCase),
    ...(smokeCase.passes.length === 0 ? ["No pass of this case ran.", ""] : []),
    ...smokeCase.passes.flatMap((pass) => passOf(pass, smokeCase)),
  ];
}

function helperOfCase(smokeCase: CaseReport): string[] {
  if (smokeCase.helperStub === undefined) return [];
  return [
    `Helper: the helper's stand-in on this machine, playing the scenario ${smokeCase.helperStub}, in place of the helper above.`,
    "",
  ];
}

function passOf(pass: PassReport, smokeCase: CaseReport): string[] {
  const result = pass.passed
    ? "passed"
    : `failed${pass.failure === undefined ? "" : `: ${pass.failure}`}`;
  return [
    `### Pass ${pass.pass}`,
    "",
    `- Run key: ${pass.runKey}`,
    `- Result: ${result}`,
    `- Time: ${seconds(pass.durationMs)}`,
    `- Helper: ${helperOf(pass.helper)}`,
    `- Drafts: ${pass.drafts.length}`,
    `- Paragraphs: ${pass.paragraphCount ?? "no email"}`,
    `- Calls: ${usageLine(pass.usage)}`,
    "",
    ...emailBlockOf(pass, smokeCase),
    "Drafts and the guards' verdicts:",
    "",
    ...pass.drafts.flatMap(draftOf),
    "Checks:",
    "",
    ...pass.checks.map(
      (check) => `- ${check.passed ? "passed" : "FAILED"}: ${check.name} (${check.detail})`,
    ),
    "",
    ...scoresOf(pass),
  ];
}

function emailBlockOf(pass: PassReport, smokeCase: CaseReport): string[] {
  const email = pass.email === undefined ? ["No email was produced."] : fenced(pass.email);
  const sample =
    smokeCase.sample === undefined
      ? []
      : ["The brief's sample for this case:", "", ...fenced(smokeCase.sample.email), ""];
  return ["The email:", "", ...email, "", ...sample];
}

function draftOf(draft: DraftReport): string[] {
  const verdicts = draft.verdicts.map((verdict) => {
    const issues = verdict.issues
      .map((issue) => ` "${issue.excerpt}": ${issue.explanation}`)
      .join(";");
    return `  - ${verdict.passed ? "passed" : "REJECTED"}: ${verdict.condition}${issues}`;
  });
  const text = draft.passed ? [] : ["", ...fenced(draft.email).map((line) => `  ${line}`)];
  return [
    `- Draft ${draft.number}: ${draft.passed ? "passed" : "rejected"}`,
    ...verdicts,
    ...text,
    "",
  ];
}

function scoresOf(pass: PassReport): string[] {
  if (pass.scoresUnavailable !== undefined) return [`No scores: ${pass.scoresUnavailable}`, ""];
  const rows = Object.entries(pass.scores).map(([name, value]): [string, string] => [
    name,
    figure(value),
  ]);
  if (rows.length === 0) return ["No scores: no email was produced.", ""];
  return [...tableOf(["Score", "Value"], rows), ""];
}

function figuresOfCase(smokeCase: CaseReport): string[] {
  const figures = smokeCase.aggregate;
  if (figures === undefined) return [`### ${smokeCase.name}`, "", "No pass of this case ran.", ""];
  return [
    `### ${smokeCase.name}`,
    "",
    ...sharesOf(figures),
    "",
    ...tableOf(
      ["Check", "Share passed"],
      Object.entries(figures.checkShares).map(([name, share]) => [name, percent(share)]),
    ),
    "",
    ...tableOf(
      ["Guard condition", "Drafts rejected"],
      Object.entries(figures.guardRejections).map(([name, count]) => [name, String(count)]),
    ),
    "",
    ...scoreFiguresOf(figures.scores),
  ];
}

function sharesOf(figures: CaseFigures): string[] {
  return [
    `- Passes: ${figures.runs}`,
    `- Passes that produced an email: ${percent(figures.emailShare)}`,
    `- Passes whose first draft passed the guards: ${percent(figures.firstDraftPassShare)}`,
    `- Passes with three paragraphs: ${percent(figures.threeParagraphShare)}`,
    `- Passes that passed every check: ${percent(figures.passShare)}`,
    `- Median time of a pass: ${seconds(figures.medianDurationMs)}`,
  ];
}

function scoreFiguresOf(scores: Record<string, ScoreFigures>): string[] {
  const rows = Object.entries(scores).map(([name, each]): string[] => [
    name,
    figure(each.median),
    figure(each.lowest),
    figure(each.highest),
    figure(each.interquartileRange),
  ]);
  if (rows.length === 0) return ["No scores were computed.", ""];
  return [
    ...tableOf(["Score", "Median", "Lowest", "Highest", "Spread (interquartile range)"], rows),
    "",
  ];
}

function totalsOf(totals: Usage): string[] {
  return [
    "## Totals",
    "",
    `- Writing calls: ${totals.writingCalls} (${totals.writingAttempts} attempts)`,
    `- Embedding calls: ${totals.embeddingCalls}`,
    `- Tokens, as the answers reported them: ${totals.inputTokens} input and ${totals.outputTokens} output for writing, ${totals.embeddingTokens} for embedding`,
    `- Spent, at the set prices: ${dollars(totals.spentUsd)}`,
    "",
  ];
}

function helperOf(helper: HelperAnswer | undefined): string {
  if (helper === undefined) return "not recorded";
  if (helper.kind === "failed") return `gave nothing (${helper.reason}); treatment no_hints`;
  return `answered ${JSON.stringify(helper.hints)}; treatment ${helper.treatment}`;
}

function usageLine(usage: Usage): string {
  return `${usage.writingCalls} writing (${usage.inputTokens} in, ${usage.outputTokens} out), ${usage.embeddingCalls} embedding (${usage.embeddingTokens}), ${dollars(usage.spentUsd)}`;
}

function tableOf(headings: readonly string[], rows: readonly (readonly string[])[]): string[] {
  const line = (cells: readonly string[]) => `| ${cells.join(" | ")} |`;
  return [line(headings), line(headings.map(() => "---")), ...rows.map(line)];
}

function fenced(text: string): string[] {
  return ["```text", ...text.split("\n"), "```"];
}

const FIGURE_DECIMALS = 3;

function figure(value: number): string {
  return value.toFixed(FIGURE_DECIMALS);
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function seconds(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1)} s`;
}
