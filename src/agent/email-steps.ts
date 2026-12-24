import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { ProducedEmail } from "../database/recorder.ts";
import { EventName, type GuardsIssue } from "../events/events.ts";
import { type Embedder, scoreAlignment } from "../guards/alignment.ts";
import type { Guards } from "../guards/guards.ts";
import { HELPER_SERVICE } from "../helper/helper-client.ts";
import type { FinishedEmbeddingCall } from "../model/embeddings.ts";
import { storeModelCall, storeServiceCall } from "./call-record.ts";
import { HintTreatment, treatmentOf } from "./confidence.ts";
import { isKept, type KeptStream, replayOf, textOf } from "./draft-stream.ts";
import { asModelFailure } from "./email-errors.ts";
import type { EmailGraphState, EmailParts } from "./email-graph.ts";
import { type DraftIssue, type EmailState, Tone } from "./email-state.ts";
import { HandlerChatModel } from "./handler-chat-model.ts";
import { companyInfoSegment } from "./prompt/company-info.ts";
import { buildEmailPrompt } from "./prompt/email-prompt.ts";
import { toneText } from "./prompt/tone.ts";
import { salutationFrame, withSalutation } from "./salutation.ts";

/**
 * The email graph's steps (plans/10-agent.md, Edge contracts, The steps). Each is one
 * function from the state to an addition to the state.
 */

/** What a step is made with: the run's key, and the parts of the run. */
export interface StepParts extends EmailParts {
  runKey: string;
  guards: Guards;
}

/** The draft the model wrote last, waiting on the guards. */
export interface WrittenDraft {
  /** 1 for the first draft, one more for each rewrite. */
  number: number;
  /** As the model streamed it, without a greeting or a sign-off. */
  body: string;
  stream: KeptStream;
  provider: string;
  model: string;
}

export interface PassedDraft {
  number: number;
  /** The body with the greeting and the sign-off the program adds. */
  email: string;
}

type StateUpdate = Partial<EmailGraphState>;

/** The names the steps' checkpoints and stored calls are filed under. */
export enum EmailStep {
  Hints = "hints",
  Prompt = "prompt",
  Write = "write",
  Guards = "guards",
  Alignment = "alignment",
  /** The email is written to the database, as the last thing a run that produced one does. */
  Store = "store",
  /** The run ends failed: every draft allowed was rejected. */
  Rejected = "rejected",
}

/**
 * Asks the helper. A helper that fails after its retries ends the run with its
 * `HelperUnavailableError`: no email is written without its answer (plans/10-agent.md, Decided).
 */
export function hintsStep(parts: StepParts) {
  const tell = parts.onEvent ?? (() => {});
  const where = { runKey: parts.runKey, step: EmailStep.Hints };
  return async ({ inputs }: EmailGraphState): Promise<StateUpdate> => {
    tell({ name: EventName.HintsRequested, companyName: inputs.companyName });
    const hints = await parts.helper.hintsFor(inputs.companyName, {
      onEvent: parts.onEvent,
      onCallFinished: (call) =>
        storeServiceCall(parts.recorder, where, { service: HELPER_SERVICE, ...call }),
    });
    const treatment = treatmentOf(hints.confidence, parts.settings.helperConfidenceLines);
    tell({ name: EventName.HintsReceived, treatment, confidence: hints.confidence });
    return { helper: { hints, treatment } };
  };
}

/** Builds the next request from the state alone, so a resumed run builds the same one. */
export function promptStep() {
  return async (state: EmailGraphState): Promise<StateUpdate> => ({
    request: buildEmailPrompt(emailStateOf(state)),
  });
}

function emailStateOf({ inputs, helper, drafts }: EmailGraphState): EmailState {
  return { inputs, helper, drafts };
}

/** The model streams a draft of the body, through the handler; the stream is kept for the guards. */
export function writeStep(parts: StepParts) {
  return async (state: EmailGraphState): Promise<StateUpdate> => {
    const number = state.drafts.length + 1;
    parts.onEvent?.({ name: EventName.DraftRequested, draftNumber: number });
    const stream: KeptStream = [];
    const chatModel = chatModelKeeping(stream, state, parts);
    const message = await chatModel
      .invoke([
        new SystemMessage(state.request.instructions),
        new HumanMessage(state.request.input),
      ])
      .catch((failure: unknown) => {
        throw asModelFailure(failure, number);
      });
    const body = textOf(stream);
    // HandlerChatModel puts the provider and the model that answered on every message it returns.
    const { provider, model } = message.response_metadata as { provider: string; model: string };
    return { latest: { number, body, stream, provider, model } };
  };
}

function chatModelKeeping(stream: KeptStream, state: EmailGraphState, parts: StepParts) {
  const where = { runKey: parts.runKey, step: EmailStep.Write };
  return new HandlerChatModel({
    handler: parts.handler.keptTo(state.model),
    requestKind: state.request.kind,
    listeners: {
      onEvent: (event) => {
        if (isKept(event)) stream.push(event);
        parts.onEvent?.(event);
      },
      onCallFinished: (call) => storeModelCall(parts.recorder, where, call),
    },
  });
}

/** Every condition is run on the draft; a rejected draft joins the state with its issues. */
export function guardsStep(parts: StepParts) {
  const tell = parts.onEvent ?? (() => {});
  return async ({ latest, inputs }: EmailGraphState): Promise<StateUpdate> => {
    const draft = {
      number: latest.number,
      events: replayOf(latest.stream),
      frame: salutationFrame(inputs),
    };
    const report = await parts.guards.check(draft, tell);
    if (!report.passed) return rejected(latest, report.issues);
    return { passed: { number: latest.number, email: withSalutation(latest.body, inputs) } };
  };
}

function rejected(latest: WrittenDraft, issues: GuardsIssue[]): StateUpdate {
  const draft = { number: latest.number, text: latest.body, issues: issues.map(draftIssueOf) };
  return { drafts: [draft] };
}

/** An issue as the prompt shows it to the model: the rule, and the part that broke it with what is wrong. */
function draftIssueOf(issue: GuardsIssue): DraftIssue {
  return { rule: issue.rule, location: `"${issue.excerpt}" ${issue.explanation}` };
}

/**
 * The alignment score of the passing draft (plans/12-guards.md): the body, against the text of
 * the tone asked for, the text of the other tone, and the company's details as the model was
 * given them. It rejects nothing; a score that could not be made is kept as such, with why.
 */
export function alignmentStep(parts: StepParts) {
  return async (state: EmailGraphState): Promise<StateUpdate> => {
    const { tone } = state.inputs;
    const alignmentScore = await scoreAlignment(embedderRecordingTheCall(parts), {
      body: state.latest.body.trim(),
      toneAskedFor: toneText(tone),
      toneNotAskedFor: toneText(otherToneThan(tone)),
      companyInfo: companyInfoSegment(emailStateOf(state)),
    });
    return { alignmentScore };
  };
}

/** The run's embedder, storing its finished call under the run and the alignment step. */
function embedderRecordingTheCall(parts: StepParts): Embedder {
  const where = { runKey: parts.runKey, step: EmailStep.Alignment };
  const onCallFinished = (call: FinishedEmbeddingCall) =>
    storeModelCall(parts.recorder, where, call);
  return { embed: (texts) => parts.embedder.embed(texts, { onCallFinished }) };
}

/**
 * Stores the email the run produced, as one row (plans/09-database.md). It is a step of its own,
 * and the last, so that its checkpoint covers the row: a finished run resumed runs nothing and
 * adds none, and a failure to store fails the run before it is marked succeeded.
 */
export function storeStep(parts: StepParts) {
  return async (state: EmailGraphState): Promise<StateUpdate> => {
    await parts.recorder.storeEmail(producedEmailOf(parts.runKey, state));
    return {};
  };
}

function producedEmailOf(runKey: string, state: EmailGraphState): ProducedEmail {
  const { inputs, helper, latest, passed } = state;
  if (passed === undefined) throw new Error("There is no passed draft to store.");
  return {
    runKey,
    ...inputs,
    hints: helper.hints,
    hintsUsed: helper.treatment !== HintTreatment.NoHints,
    hintsConfidence: helper.hints.confidence,
    body: passed.email,
    provider: latest.provider,
    model: latest.model,
  };
}

function otherToneThan(tone: Tone): Tone {
  return tone === Tone.Direct ? Tone.Warm : Tone.Direct;
}
