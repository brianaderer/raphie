import type { EmailInputs, HelperAnswer } from "../agent/email-state.ts";
import type { Verdict } from "../guards/condition.ts";
import type { StubScenario } from "../helper-stub/helper-stub.ts";
import type { CaseAggregate } from "./aggregate.ts";
import type { Sample } from "./cases.ts";
import type { CheckResult } from "./checks.ts";
import type { Scores } from "./scores.ts";

/**
 * What one suite run produced, as it is written to results.json in its results folder and laid
 * out for a person in report.md (plans/15-smoke-and-evals.md, Where results are written). Two of
 * these can be compared (src/evals/comparison.ts).
 */

export interface SuiteReport {
  /** When the suite run started, as its folder is named. */
  suiteKey: string;
  startedAt: string;
  finishedAt: string;
  /** The commit of the code that ran, or why it is not known. */
  commit: string;
  passesPerCase: number;
  limitUsd: number;
  maxDrafts: number;
  models: { writing: string[]; embedding: string[] };
  /** Why the suite stopped before every pass ran; absent when it did not. */
  stop?: string;
  cases: CaseReport[];
  totals: Usage;
}

export interface CaseReport {
  name: string;
  why: string;
  inputs: EmailInputs;
  /** The scenario the helper's stand-in played on every pass of the case. */
  helperScenario: string;
  sample?: Sample;
  /** The scenario of the helper's stand-in the case's passes asked; absent when they asked helperUrl. */
  helperStub?: StubScenario;
  passes: PassReport[];
  /** Absent when no pass of the case ran. */
  aggregate?: CaseFigures;
}

/** One run of the email graph on a case. */
export interface PassReport {
  /** 1 for the first pass of the case. */
  pass: number;
  runKey: string;
  durationMs: number;
  /** An email was produced and every check on it passed. */
  passed: boolean;
  /** As a person sees it; absent when no email was produced. */
  email?: string;
  body?: string;
  /** Why no email was produced. */
  failure?: string;
  /** What the helper gave and the treatment its confidence earned; absent if never recorded. */
  helper?: HelperAnswer;
  drafts: DraftReport[];
  paragraphCount?: number;
  checks: CheckResult[];
  scores: Scores;
  /** Why the email has no scores. */
  scoresUnavailable?: string;
  usage: Usage;
}

export interface DraftReport {
  number: number;
  passed: boolean;
  /** The whole email the guards checked: greeting, draft and sign-off. */
  email: string;
  verdicts: Verdict[];
}

/** The model calls made and the tokens their answers reported. */
export interface Usage {
  writingCalls: number;
  /** Every attempt of every writing call, retries included. */
  writingAttempts: number;
  embeddingCalls: number;
  inputTokens: number;
  outputTokens: number;
  embeddingTokens: number;
  spentUsd: number;
}

/** src/evals/aggregate.ts's figures of a case's passes, and the suite's own shares beside them. */
export interface CaseFigures extends CaseAggregate {
  /** The passes that produced an email whose every check passed. */
  passShare: number;
  threeParagraphShare: number;
  /** Each check's share of the emails it was run on that passed it. */
  checkShares: Record<string, number>;
  /** How many drafts each guard condition rejected. */
  guardRejections: Record<string, number>;
  medianDurationMs: number;
}
