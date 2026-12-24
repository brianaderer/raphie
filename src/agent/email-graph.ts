import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { ConfidenceLines } from "../config/config.ts";
import type { RunRecorder } from "../database/recorder.ts";
import type { DraftEvent, GuardsEvent, HintsEvent, RequestEvent } from "../events/events.ts";
import type { AlignmentScore, Embedder } from "../guards/alignment.ts";
import { BRIEF_CONDITIONS } from "../guards/conditions/brief-conditions.ts";
import { noSalutationInBody } from "../guards/conditions/no-salutation-in-body.ts";
import { Guards } from "../guards/guards.ts";
import type { GoToMarketHelper } from "../helper/helper-client.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";
import { type Checkpointed, historyOf, runCheckpointed } from "./checkpointed-run.ts";
import type { Checkpointer } from "./checkpointer.ts";
import { EveryDraftRejectedError } from "./email-errors.ts";
import type { EmailInputs, HelperAnswer, RejectedDraft } from "./email-state.ts";
import {
  alignmentStep,
  EmailStep,
  guardsStep,
  hintsStep,
  type PassedDraft,
  promptStep,
  type WrittenDraft,
  writeStep,
} from "./email-steps.ts";
import { SENDER } from "./salutation.ts";

/**
 * The email graph (plans/10-agent.md, Flow): four inputs in, one cold outreach email out, by a
 * fixed sequence of steps. The helper is asked for hints, and the run ends there with no email
 * when it gives none after its retries; the prompt is built from the state; the
 * model writes a draft, streamed, through the request handler; the guards check the whole email,
 * and the email that passes is given its alignment score.
 * A rejected draft and its issues join the state and the graph goes back to the prompt, so the
 * rewrite is built from the checkpointed state, up to the limit of drafts. The model chooses
 * none of the steps.
 *
 * It runs under the run's key with the checkpointer, as the hello graph does, and every call it
 * makes is stored under the run and the step that made it, on every path.
 */

export { EmailStep };

/** The brief's six, and the condition that the body carries no greeting or sign-off of its own. */
/** What every draft is checked against: the brief's six rules, and that the body carries no salutation. */
export const EMAIL_CONDITIONS = [...BRIEF_CONDITIONS, noSalutationInBody(SENDER)];

/** Everything a caller is told while the graph runs, in order. */
export type EmailRunEvent = RequestEvent | GuardsEvent | HintsEvent | DraftEvent;

export interface EmailSettings {
  /** The most drafts of one email, the first and its rewrites (GUARDS_MAX_DRAFTS). */
  maxDrafts: number;
  /** Where the helper's confidence moves from one treatment to the next. */
  helperConfidenceLines: ConfidenceLines;
}

export interface EmailParts {
  handler: ModelRequestHandler;
  /** Makes the alignment score's one embeddings request; the handler, in the program. */
  embedder: Embedder;
  helper: GoToMarketHelper;
  recorder: RunRecorder;
  checkpointer: Checkpointer;
  settings: EmailSettings;
  /** The brief's six conditions and the one against a salutation in the body, unless others are given. */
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
  /** What the helper gave, with the treatment its confidence earned. */
  helper: HelperAnswer;
  provider: string;
  model: string;
  /** Both numbers and the embedding model, or that there is no score and why. It rejected nothing. */
  alignment: AlignmentScore;
}

const EmailGraphState = Annotation.Root({
  inputs: Annotation<EmailInputs>(),
  helper: Annotation<HelperAnswer>(),
  drafts: Annotation<RejectedDraft[]>({
    reducer: (earlier, added) => [...earlier, ...added],
    default: () => [],
  }),
  /** The request for the next draft, as the prompt step built it. */
  request: Annotation<ModelRequest>(),
  latest: Annotation<WrittenDraft>(),
  passed: Annotation<PassedDraft | undefined>(),
  alignmentScore: Annotation<AlignmentScore>(),
});

export type EmailGraphState = typeof EmailGraphState.State;

/**
 * Runs the email graph under the run's key: a new run from the start; a run that stopped
 * part-way from its last checkpoint, repeating no finished step; a finished run not at all,
 * answering with what it saved, the alignment score included. Raises `HelperUnavailableError`
 * (src/helper/helper-client.ts), `ModelFailedError`, `EveryDraftRejectedError`
 * (src/agent/email-errors.ts) or `ConditionCouldNotRunError` (src/guards/guards.ts), after the
 * run has been recorded as failed.
 */
export async function writeEmail(run: EmailRun, parts: EmailParts): Promise<WrittenEmail> {
  const graph = emailGraph(run.runKey, parts);
  const firstState = { inputs: run.inputs };
  const checkpointed = { runKey: run.runKey, request: run.inputs, firstState };
  const state = await runCheckpointed(graph, checkpointed, parts.recorder);
  return writtenEmailOf(run.runKey, state);
}

/** The run's checkpoints, oldest first, each with the step whose result it holds. */
export async function emailHistory(runKey: string, parts: EmailParts): Promise<Checkpointed[]> {
  return historyOf(emailGraph(runKey, parts), runKey);
}

/** The inputs a run was started with, from its latest checkpoint; none when nothing is saved under the key. */
export async function inputsSavedUnder(
  runKey: string,
  parts: EmailParts,
): Promise<EmailInputs | undefined> {
  const latest = (await emailHistory(runKey, parts)).at(-1);
  return latest?.values.inputs as EmailInputs | undefined;
}

function emailGraph(runKey: string, parts: EmailParts) {
  const steps = { runKey, ...parts, guards: parts.guards ?? new Guards(EMAIL_CONDITIONS) };
  return new StateGraph(EmailGraphState)
    .addNode(EmailStep.Hints, hintsStep(steps))
    .addNode(EmailStep.Prompt, promptStep())
    .addNode(EmailStep.Write, writeStep(steps))
    .addNode(EmailStep.Guards, guardsStep(steps))
    .addNode(EmailStep.Alignment, alignmentStep(steps))
    .addNode(EmailStep.Rejected, giveUp)
    .addEdge(START, EmailStep.Hints)
    .addEdge(EmailStep.Hints, EmailStep.Prompt)
    .addEdge(EmailStep.Prompt, EmailStep.Write)
    .addEdge(EmailStep.Write, EmailStep.Guards)
    .addConditionalEdges(EmailStep.Guards, afterTheGuards(parts.settings.maxDrafts), [
      EmailStep.Alignment,
      EmailStep.Prompt,
      EmailStep.Rejected,
    ])
    .addEdge(EmailStep.Alignment, END)
    .compile({ checkpointer: parts.checkpointer });
}

/** A passed draft is scored and ends the run; a rejected one goes back to the prompt while drafts are left. */
function afterTheGuards(maxDrafts: number) {
  return (state: EmailGraphState) => {
    if (state.passed !== undefined) return EmailStep.Alignment;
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
  const { latest, helper, passed, alignmentScore } = state;
  if (passed === undefined) throw new Error("The run ended with no draft passed.");
  return {
    runKey,
    email: passed.email,
    drafts: passed.number,
    helper,
    provider: latest.provider,
    model: latest.model,
    alignment: alignmentScore,
  };
}
