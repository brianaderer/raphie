import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { ConfidenceLines } from "../config/config.ts";
import type { RunRecorder } from "../database/recorder.ts";
import type { GuardsEvent, HintsEvent, RequestEvent } from "../events/events.ts";
import { BRIEF_CONDITIONS } from "../guards/conditions/brief-conditions.ts";
import { Guards } from "../guards/guards.ts";
import type { GoToMarketHelper } from "../helper/helper-client.ts";
import type { ModelChoice } from "../model/chooser.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";
import {
  type Checkpointed,
  historyOf,
  lastStateOf,
  runCheckpointed,
  stepAheadOf,
} from "./checkpointed-run.ts";
import type { Checkpointer } from "./checkpointer.ts";
import { EveryDraftRejectedError } from "./email-errors.ts";
import type { EmailInputs, HelperAnswer, RejectedDraft } from "./email-state.ts";
import {
  EmailStep,
  guardsStep,
  hintsStep,
  type PassedDraft,
  promptStep,
  type WrittenDraft,
  writeStep,
} from "./email-steps.ts";
import { type RunToResume, resumeRun } from "./resume.ts";

/**
 * The email graph (plans/10-agent.md, Flow): four inputs in, one cold outreach email out, by a
 * fixed sequence of steps. The helper is asked for hints; the prompt is built from the state; the
 * model writes a draft, streamed, through the request handler; the guards check the whole email.
 * A rejected draft and its issues join the state and the graph goes back to the prompt, so the
 * rewrite is built from the checkpointed state, up to the limit of drafts. The model chooses
 * none of the steps.
 *
 * It runs under the run's key with the checkpointer, as the hello graph does, and every call it
 * makes is stored under the run and the step that made it, on every path.
 */

export { EmailStep };

/** The graph's name, as a run's record keeps it. */
export const EMAIL_GRAPH = "email";

/** Everything a caller is told while the graph runs, in order. */
export type EmailRunEvent = RequestEvent | GuardsEvent | HintsEvent;

export interface EmailSettings {
  /** The most drafts of one email, the first and its rewrites (GUARDS_MAX_DRAFTS). */
  maxDrafts: number;
  /** Where the helper's confidence moves from one treatment to the next. */
  helperConfidenceLines: ConfidenceLines;
}

export interface EmailParts {
  handler: ModelRequestHandler;
  helper: GoToMarketHelper;
  recorder: RunRecorder;
  checkpointer: Checkpointer;
  settings: EmailSettings;
  /** The brief's six conditions unless others are given. */
  guards?: Guards;
  onEvent?: (event: EmailRunEvent) => void;
}

export interface EmailRun {
  runKey: string;
  inputs: EmailInputs;
}

export interface WrittenEmail {
  runKey: string;
  /** The email as a person sees it: the greeting, the body and the sign-off. */
  email: string;
  /** How many drafts it took, the one that passed included. */
  drafts: number;
  /** What the helper gave, with the treatment its confidence earned, or that it gave nothing and why. */
  helper: HelperAnswer;
  provider: string;
  model: string;
}

const EmailGraphState = Annotation.Root({
  inputs: Annotation<EmailInputs>(),
  /** The model the run first used, chosen as it starts, so every draft and a resume ask the same one. */
  model: Annotation<ModelChoice>(),
  helper: Annotation<HelperAnswer>(),
  drafts: Annotation<RejectedDraft[]>({
    reducer: (earlier, added) => [...earlier, ...added],
    default: () => [],
  }),
  /** The request for the next draft, as the prompt step built it. */
  request: Annotation<ModelRequest>(),
  latest: Annotation<WrittenDraft>(),
  passed: Annotation<PassedDraft | undefined>(),
});

export type EmailGraphState = typeof EmailGraphState.State;

/**
 * A new run of the email graph under its key, on the model the handler chooses as it starts.
 * Raises `ModelFailedError`, `EveryDraftRejectedError`, `ConditionCouldNotRunError` or
 * `SalutationInBodyError` (src/agent/email-errors.ts), after the run has been recorded as
 * failed; and RunKeyTakenError, running nothing, for a key a run already has.
 */
export async function writeEmail(run: EmailRun, parts: EmailParts): Promise<WrittenEmail> {
  const graph = emailGraph(run.runKey, parts);
  const firstState = { inputs: run.inputs, model: parts.handler.chosenModel() };
  const checkpointed = { runKey: run.runKey, graph: EMAIL_GRAPH, request: run.inputs, firstState };
  const state = await runCheckpointed(graph, checkpointed, parts.recorder);
  return writtenEmailOf(run.runKey, state);
}

/**
 * An email run continued through the one resume, `resumeRun` (src/agent/resume.ts): no finished
 * step is repeated, and a finished run answers with its saved email, or raises its saved failure,
 * calling nothing.
 */
export async function resumeEmail(from: RunToResume, parts: EmailParts): Promise<WrittenEmail> {
  const state = await resumeRun(emailGraph(from.runKey, parts), from, parts.recorder);
  return writtenEmailOf(from.runKey, state);
}

/** What reading a run's checkpoints needs: no model, no helper, no recorder. */
export interface EmailReading {
  checkpointer: Checkpointer;
}

/** The run's checkpoints, oldest first, each with the step whose result it holds. */
export async function emailHistory(runKey: string, reading: EmailReading): Promise<Checkpointed[]> {
  return historyOf(readingGraph(reading), runKey);
}

/** The email a finished run saved, greeting and sign-off included. */
export async function emailOf(runKey: string, reading: EmailReading): Promise<string> {
  const state = (await lastStateOf(readingGraph(reading), runKey)) as Partial<EmailGraphState>;
  if (state.passed === undefined || state.latest === undefined) throw new NoSavedEmailError(runKey);
  return state.latest.email;
}

/** The step a run that stopped part-way was on: the next one its last checkpoint had to run. */
export async function emailStoppedAt(runKey: string, reading: EmailReading): Promise<string> {
  return stepAheadOf(readingGraph(reading), runKey);
}

/** The run has no passed email saved: it has not finished, it failed, or no run has its key. */
export class NoSavedEmailError extends Error {
  constructor(runKey: string) {
    super(`The run ${runKey} has no saved email.`);
    this.name = "NoSavedEmailError";
  }
}

/** The graph, compiled with the checkpointer, its steps calling the helper and the model. */
export function emailGraph(runKey: string, parts: EmailParts) {
  const steps = { runKey, ...parts, guards: parts.guards ?? new Guards(BRIEF_CONDITIONS) };
  return compiledEmail(
    {
      [EmailStep.Hints]: hintsStep(steps),
      [EmailStep.Prompt]: promptStep(),
      [EmailStep.Write]: writeStep(steps),
      [EmailStep.Guards]: guardsStep(steps),
      [EmailStep.Rejected]: giveUp,
      afterTheGuards: afterTheGuards(parts.settings.maxDrafts),
    },
    parts.checkpointer,
  );
}

type EmailStepFunction = (state: EmailGraphState) => Promise<Partial<EmailGraphState>>;
type EmailSteps = Record<EmailStep, EmailStepFunction> & {
  afterTheGuards: (state: EmailGraphState) => string;
};

/** The same graph, for reading what was saved; reading runs no step, so it is given none. */
function readingGraph(reading: EmailReading) {
  const runsNothing = async (): Promise<never> => {
    throw new Error("A graph opened to read a run's checkpoints runs no step.");
  };
  return compiledEmail(
    {
      [EmailStep.Hints]: runsNothing,
      [EmailStep.Prompt]: runsNothing,
      [EmailStep.Write]: runsNothing,
      [EmailStep.Guards]: runsNothing,
      [EmailStep.Rejected]: runsNothing,
      afterTheGuards: () => {
        throw new Error("A graph opened to read a run's checkpoints routes nothing.");
      },
    },
    reading.checkpointer,
  );
}

function compiledEmail(steps: EmailSteps, checkpointer: Checkpointer) {
  return new StateGraph(EmailGraphState)
    .addNode(EmailStep.Hints, steps[EmailStep.Hints])
    .addNode(EmailStep.Prompt, steps[EmailStep.Prompt])
    .addNode(EmailStep.Write, steps[EmailStep.Write])
    .addNode(EmailStep.Guards, steps[EmailStep.Guards])
    .addNode(EmailStep.Rejected, steps[EmailStep.Rejected])
    .addEdge(START, EmailStep.Hints)
    .addEdge(EmailStep.Hints, EmailStep.Prompt)
    .addEdge(EmailStep.Prompt, EmailStep.Write)
    .addEdge(EmailStep.Write, EmailStep.Guards)
    .addConditionalEdges(EmailStep.Guards, steps.afterTheGuards, [
      END,
      EmailStep.Prompt,
      EmailStep.Rejected,
    ])
    .compile({ checkpointer });
}

/** A passed draft ends the run; a rejected one goes back to the prompt while drafts are left. */
function afterTheGuards(maxDrafts: number) {
  return (state: EmailGraphState) => {
    if (state.passed !== undefined) return END;
    if (state.drafts.length >= maxDrafts) return EmailStep.Rejected;
    return EmailStep.Prompt;
  };
}

/**
 * The run's failure, raised from the state. It is a step of its own so the last draft and its
 * issues are checkpointed before it: run again, it raises the same failure and calls nothing.
 */
async function giveUp(state: EmailGraphState): Promise<Partial<EmailGraphState>> {
  const lastDraft = state.drafts.at(-1);
  if (lastDraft === undefined) throw new Error("The run gave up with no draft written.");
  throw new EveryDraftRejectedError(lastDraft, state.drafts.length);
}

function writtenEmailOf(runKey: string, state: EmailGraphState): WrittenEmail {
  const { latest, helper } = state;
  return {
    runKey,
    email: latest.email,
    drafts: latest.number,
    helper,
    provider: latest.provider,
    model: latest.model,
  };
}
