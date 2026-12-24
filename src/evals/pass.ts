import { randomUUID } from "node:crypto";
import type { Checkpointer } from "../agent/checkpointer.ts";
import {
  EMAIL_CONDITIONS,
  type EmailParts,
  type EmailSettings,
  emailHistory,
  writeEmail,
} from "../agent/email-graph.ts";
import { type HelperAnswer, Tone } from "../agent/email-state.ts";
import { EmailStep } from "../agent/email-steps.ts";
import { companyInfoSegment } from "../agent/prompt/company-info.ts";
import { toneText } from "../agent/prompt/tone.ts";
import type { RunRecorder, StoredResponse } from "../database/recorder.ts";
import { AttemptOutcomeKind } from "../events/events.ts";
import type { GuardsReport } from "../guards/guards.ts";
import type { GoToMarketHelper } from "../helper/helper-client.ts";
import type { StandInScenario } from "../helper-stand-in/scenarios.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import type { SmokeCase } from "./cases.ts";
import { type CheckResult, checksOf, recordCheckOf } from "./checks.ts";
import { bodyOfEmail, paragraphsOf } from "./paragraphs.ts";
import { RecordingGuards } from "./recording-guards.ts";
import { type Scores, scoresOf, type TextsToScore, textsToEmbed } from "./scores.ts";
import { CallKind, type TokensUsed } from "./spending.ts";
import type { DraftReport, PassReport } from "./suite-report.ts";
import type { VectorBook } from "./vector-book.ts";

/**
 * One pass of the suite: the real email graph runs once on the case, under a run key of its own,
 * through the handler and the helper's stand-in playing the case's scenario; then every check is run on what it produced and the
 * email is scored. A pass that produces no email is a result too, with its reason.
 */

/** The helper's stand-in while it plays one scenario, with the client that asks it. */
export interface HelperInPlay {
  helper: GoToMarketHelper;
  close(): Promise<void>;
}

export interface PassParts {
  handler: ModelRequestHandler;
  /** Starts the helper's stand-in on a scenario; the pass closes it when the run has ended. */
  helperPlaying(scenario: StandInScenario): Promise<HelperInPlay>;
  recorder: RunRecorder;
  checkpointer: Checkpointer;
  settings: EmailSettings;
  book: VectorBook;
}

/** A pass, and the tokens of every model call it made, for the spending limit. */
export interface PassOutcome {
  report: Omit<PassReport, "usage">;
  calls: TokensUsed[];
  writingCalls: number;
  writingAttempts: number;
}

export async function runPass(
  smokeCase: SmokeCase,
  pass: number,
  parts: PassParts,
): Promise<PassOutcome> {
  const started = Date.now();
  const run = await runTheGraph(smokeCase, parts);
  const common = { pass, runKey: run.runKey, drafts: run.drafts, ...helperField(run.helper) };
  const writing = writingCallsOf(run.stored);
  const record = recordCheckOf(run.stored, run.drafts.length);
  if ("failure" in run.written) {
    const failed = { passed: false, failure: run.written.failure, checks: [record], scores: {} };
    return { report: { ...common, ...failed, durationMs: Date.now() - started }, ...writing };
  }
  const produced = { ...run.written, record };
  const email = await checkedAndScored(produced, smokeCase, parts.book);
  const report = { ...common, ...email.report, durationMs: Date.now() - started };
  return { report, ...writing, calls: [...writing.calls, ...email.calls] };
}

interface RunOfTheGraph {
  runKey: string;
  written: WrittenOrWhyNot;
  helper: HelperAnswer | undefined;
  drafts: DraftReport[];
  stored: StoredResponse[];
}

/** The email graph once, under a new run key, and what its record and its guards kept. */
async function runTheGraph(smokeCase: SmokeCase, parts: PassParts): Promise<RunOfTheGraph> {
  const runKey = randomUUID();
  const guards = new RecordingGuards(EMAIL_CONDITIONS);
  const playing = await parts.helperPlaying(smokeCase.helperScenario);
  const emailParts = { ...parts, helper: playing.helper, guards, embedder: parts.handler };
  try {
    return {
      runKey,
      written: await writtenOrWhyNot(runKey, smokeCase, emailParts),
      helper: await helperAnswerOf(runKey, emailParts),
      drafts: guards.reports.map(draftReportOf),
      stored: await parts.recorder.responsesOf(runKey),
    };
  } finally {
    await playing.close();
  }
}

function draftReportOf(report: GuardsReport): DraftReport {
  const { draftNumber, passed, email, verdicts } = report;
  return { number: draftNumber, passed, email, verdicts };
}

function helperField(helper: HelperAnswer | undefined): { helper?: HelperAnswer } {
  return helper === undefined ? {} : { helper };
}

interface ProducedEmail {
  email: string;
  helper: HelperAnswer;
  /** The check of the run's record, made on every pass. */
  record: CheckResult;
}

/** An email's checks and scores; it passes when every check does. */
async function checkedAndScored(produced: ProducedEmail, smokeCase: SmokeCase, book: VectorBook) {
  const { email, helper, record } = produced;
  const body = bodyOfEmail(email);
  const checks = [...checksOf({ email, body, inputs: smokeCase.inputs }), record];
  const scored = await scoredOrWhyNot(textsToScoreOf(smokeCase, body, helper), book);
  const passed = checks.every((check) => check.passed);
  const paragraphCount = paragraphsOf(body).length;
  const report = { passed, email, body, paragraphCount, checks, ...scored.report };
  return { report, calls: scored.calls };
}

type WrittenOrWhyNot = { email: string; helper: HelperAnswer } | { failure: string };

/** Every way a run can end without an email is a result of the pass, never the suite's failure. */
async function writtenOrWhyNot(
  runKey: string,
  smokeCase: SmokeCase,
  parts: EmailParts,
): Promise<WrittenOrWhyNot> {
  try {
    const written = await writeEmail({ runKey, inputs: smokeCase.inputs }, parts);
    return { email: written.email, helper: written.helper };
  } catch (failure) {
    return {
      failure: failure instanceof Error ? `${failure.name}: ${failure.message}` : String(failure),
    };
  }
}

/** The helper's answer as the run's last checkpoint holds it, on every path the run can end. */
async function helperAnswerOf(
  runKey: string,
  parts: EmailParts,
): Promise<HelperAnswer | undefined> {
  const history = await emailHistory(runKey, parts);
  return history.at(-1)?.values.helper as HelperAnswer | undefined;
}

function textsToScoreOf(smokeCase: SmokeCase, body: string, helper: HelperAnswer): TextsToScore {
  const { inputs, sample } = smokeCase;
  const otherTone = inputs.tone === Tone.Direct ? Tone.Warm : Tone.Direct;
  return {
    body,
    toneAskedFor: toneText(inputs.tone),
    toneNotAskedFor: toneText(otherTone),
    companyInfo: companyInfoSegment({ inputs, helper, drafts: [] }),
    ...(sample === undefined ? {} : { sample: sample.body }),
  };
}

interface Scored {
  report: { scores: Scores } | { scores: Scores; scoresUnavailable: string };
  calls: TokensUsed[];
}

/** A failed embedding request leaves the email and its checks standing, with no scores and why. */
async function scoredOrWhyNot(texts: TextsToScore, book: VectorBook): Promise<Scored> {
  let learned: Awaited<ReturnType<VectorBook["learn"]>>;
  try {
    learned = await book.learn(textsToEmbed(texts));
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message : String(failure);
    return { report: { scores: {}, scoresUnavailable: reason }, calls: [] };
  }
  const calls = learned.map((call) => ({ ...call, kind: CallKind.Embedding, outputTokens: 0 }));
  return { report: { scores: await scoresOf(texts, book) }, calls };
}

/** The writing calls the run's record holds: how many, their attempts, and each answer's tokens. */
function writingCallsOf(stored: readonly StoredResponse[]) {
  const writes = stored.filter((response) => response.step === EmailStep.Write);
  const answered = writes.filter((response) => response.outcome === AttemptOutcomeKind.Answered);
  return {
    writingCalls: new Set(writes.map((response) => response.requestKey)).size,
    writingAttempts: writes.length,
    calls: answered.map(tokensOfWriting),
  };
}

function tokensOfWriting(response: StoredResponse): TokensUsed {
  const model = String((response.request as { model?: unknown }).model ?? "");
  const usage = (response.response as { usage?: Record<string, unknown> } | undefined)?.usage ?? {};
  return {
    kind: CallKind.Writing,
    model,
    inputTokens: numberOr0(usage.input_tokens),
    outputTokens: numberOr0(usage.output_tokens),
  };
}

function numberOr0(value: unknown): number {
  return typeof value === "number" ? value : 0;
}
