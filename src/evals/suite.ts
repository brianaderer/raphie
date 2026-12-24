import { type EmailInputs, Tone } from "../agent/email-state.ts";
import { toneSegment } from "../agent/prompt/tone.ts";
import type { GoToMarketHelper } from "../helper/helper-client.ts";
import { caseFiguresOf } from "./case-figures.ts";
import type { SmokeCase } from "./cases.ts";
import { paragraphsOf } from "./paragraphs.ts";
import { type PassParts, runPass } from "./pass.ts";
import { CallKind, type SpendingLimit, type TokensUsed } from "./spending.ts";
import type { CaseReport, PassReport, Usage } from "./suite-report.ts";

/**
 * A suite run (plans/15-smoke-and-evals.md, Flow): the reference texts are embedded once; then
 * each case is run the number of passes asked for, while the spending limit allows another pass;
 * then each case's figures are taken over its passes.
 */

export interface SuitePlan {
  cases: readonly SmokeCase[];
  passesPerCase: number;
}

/** The helper one case's passes ask, and how to let it go once they are done. */
export interface CaseHelper {
  helper: GoToMarketHelper;
  release(): Promise<void>;
}

export interface SuiteParts extends Omit<PassParts, "helper"> {
  /** The configured helper, or for a case that names a scenario, the stand-in playing it. */
  helperFor(smokeCase: SmokeCase): Promise<CaseHelper>;
  spending: SpendingLimit;
  /** Told of each pass as it ends, so a person can follow the run. */
  onPass?: (smokeCase: SmokeCase, pass: PassReport) => void;
}

export interface SuiteOutcome {
  cases: CaseReport[];
  /** Why the suite stopped before every pass ran. */
  stop?: string;
  totals: Usage;
}

const NO_USAGE: Usage = {
  writingCalls: 0,
  writingAttempts: 0,
  embeddingCalls: 0,
  inputTokens: 0,
  outputTokens: 0,
  embeddingTokens: 0,
  spentUsd: 0,
};

export async function runSuite(plan: SuitePlan, parts: SuiteParts): Promise<SuiteOutcome> {
  const passes = new Map(plan.cases.map((smokeCase) => [smokeCase, [] as PassReport[]]));
  let referenceCalls: TokensUsed[];
  try {
    referenceCalls = await embedReferenceTexts(plan.cases, parts);
  } catch (failure) {
    const stop = `The reference texts could not be embedded, so no score could be computed: ${messageOf(failure)}`;
    return outcomeOf(passes, NO_USAGE, stop);
  }
  const referenceUsage = usageOf(referenceCalls, 0, 0, parts.spending);
  const stop = await runEveryPass(plan, parts, passes);
  return outcomeOf(passes, referenceUsage, stop);
}

/** The two tone texts, and each sample whole and paragraph by paragraph, in one request. */
async function embedReferenceTexts(
  cases: readonly SmokeCase[],
  parts: SuiteParts,
): Promise<TokensUsed[]> {
  const tones = [Tone.Direct, Tone.Warm].map((tone) => toneSegment(stateWithTone(tone)));
  const samples = cases.flatMap((smokeCase) =>
    smokeCase.sample === undefined
      ? []
      : [smokeCase.sample.body, ...paragraphsOf(smokeCase.sample.body)],
  );
  const learned = await parts.book.learn([...tones, ...samples]);
  const calls = learned.map((call) => ({ ...call, kind: CallKind.Embedding, outputTokens: 0 }));
  parts.spending.record(calls);
  return calls;
}

function stateWithTone(tone: Tone) {
  const inputs: EmailInputs = { recipientName: "", companyName: "", companyDescription: "", tone };
  return { inputs, helper: { kind: "failed" as const, reason: "" }, drafts: [] };
}

/** Runs each case's passes in turn; answers why it stopped early, or nothing when every pass ran. */
async function runEveryPass(
  plan: SuitePlan,
  parts: SuiteParts,
  passes: Map<SmokeCase, PassReport[]>,
): Promise<string | undefined> {
  for (const smokeCase of plan.cases) {
    const stop = await runPassesOfCase(smokeCase, plan.passesPerCase, parts, passes);
    if (stop !== undefined) return stop;
  }
  return undefined;
}

/** One case's passes, against the helper the parts give for it, released however they end. */
async function runPassesOfCase(
  smokeCase: SmokeCase,
  passesPerCase: number,
  parts: SuiteParts,
  passes: Map<SmokeCase, PassReport[]>,
): Promise<string | undefined> {
  const { helper, release } = await parts.helperFor(smokeCase);
  try {
    for (let pass = 1; pass <= passesPerCase; pass += 1) {
      if (!parts.spending.allowsAnotherPass(parts.settings.maxDrafts)) {
        return parts.spending.stopReason(parts.settings.maxDrafts);
      }
      const report = await runAndCountPass(smokeCase, pass, { ...parts, helper });
      passes.get(smokeCase)?.push(report);
      parts.onPass?.(smokeCase, report);
    }
    return undefined;
  } finally {
    await release();
  }
}

async function runAndCountPass(
  smokeCase: SmokeCase,
  pass: number,
  parts: SuiteParts & PassParts,
): Promise<PassReport> {
  const outcome = await runPass(smokeCase, pass, parts);
  parts.spending.record(outcome.calls);
  const usage = usageOf(
    outcome.calls,
    outcome.writingCalls,
    outcome.writingAttempts,
    parts.spending,
  );
  return { ...outcome.report, usage };
}

function usageOf(
  calls: readonly TokensUsed[],
  writingCalls: number,
  writingAttempts: number,
  spending: SpendingLimit,
): Usage {
  const writing = calls.filter((call) => call.kind === CallKind.Writing);
  const embedding = calls.filter((call) => call.kind === CallKind.Embedding);
  return {
    writingCalls,
    writingAttempts,
    embeddingCalls: embedding.length,
    inputTokens: sumOf(writing.map((call) => call.inputTokens)),
    outputTokens: sumOf(writing.map((call) => call.outputTokens)),
    embeddingTokens: sumOf(embedding.map((call) => call.inputTokens)),
    spentUsd: sumOf(calls.map((call) => spending.costOf(call))),
  };
}

function outcomeOf(
  passes: Map<SmokeCase, PassReport[]>,
  referenceUsage: Usage,
  stop: string | undefined,
): SuiteOutcome {
  const cases = [...passes].map(([smokeCase, ofTheCase]) => caseReportOf(smokeCase, ofTheCase));
  const usages = [
    referenceUsage,
    ...cases.flatMap((each) => each.passes.map((pass) => pass.usage)),
  ];
  return { cases, ...(stop === undefined ? {} : { stop }), totals: totalOf(usages) };
}

function caseReportOf(smokeCase: SmokeCase, passes: PassReport[]): CaseReport {
  return passes.length === 0
    ? { ...smokeCase, passes }
    : { ...smokeCase, passes, aggregate: caseFiguresOf(passes) };
}

function totalOf(usages: readonly Usage[]): Usage {
  const keys = Object.keys(NO_USAGE) as (keyof Usage)[];
  return Object.fromEntries(
    keys.map((key) => [key, sumOf(usages.map((usage) => usage[key]))]),
  ) as unknown as Usage;
}

function sumOf(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure);
}
