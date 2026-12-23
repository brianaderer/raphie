import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { EventName, type GuardsIssue } from "../events/events.ts";
import type { Guards } from "../guards/guards.ts";
import {
  type CompanyHints,
  HELPER_SERVICE,
  HelperUnavailableError,
} from "../helper/helper-client.ts";
import type { ModelRequest } from "../model/provider.ts";
import { storeModelCall, storeServiceCall } from "./call-record.ts";
import { treatmentOf } from "./confidence.ts";
import { isKept, type KeptStream, replayOf, textOf } from "./draft-stream.ts";
import { asModelFailure } from "./email-errors.ts";
import type { EmailGraphState, EmailParts } from "./email-graph.ts";
import type { DraftIssue, EmailState, HelperAnswer } from "./email-state.ts";
import { HandlerChatModel } from "./handler-chat-model.ts";
import { buildEmailPrompt } from "./prompt/email-prompt.ts";
import { salutationFrame, withSalutation } from "./salutation.ts";

/**
 * The email graph's four steps (plans/10-agent.md, Edge contracts, The steps). Each is one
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
  /** The body with the greeting and the sign-off the program adds. */
  email: string;
  stream: KeptStream;
  provider: string;
  model: string;
}

export interface PassedDraft {
  number: number;
}

type StateUpdate = Partial<EmailGraphState>;

/** The names the steps' checkpoints and stored calls are filed under. */
export enum EmailStep {
  Hints = "hints",
  Prompt = "prompt",
  Write = "write",
  Guards = "guards",
  /** The run ends failed: every draft allowed was rejected. */
  Rejected = "rejected",
}

/** Asks the helper; a helper that fails after its retries leaves the state saying why, and the run goes on. */
export function hintsStep(parts: StepParts) {
  const tell = parts.onEvent ?? (() => {});
  return async ({ inputs }: EmailGraphState): Promise<StateUpdate> => {
    tell({ name: EventName.HintsRequested, companyName: inputs.companyName });
    const helper = await helperAnswerFor(inputs.companyName, parts);
    tell(hintsEventOf(helper));
    return { helper };
  };
}

async function helperAnswerFor(companyName: string, parts: StepParts): Promise<HelperAnswer> {
  const where = { runKey: parts.runKey, step: EmailStep.Hints };
  try {
    const hints = await parts.helper.hintsFor(companyName, {
      onEvent: parts.onEvent,
      onCallFinished: (call) =>
        storeServiceCall(parts.recorder, where, { service: HELPER_SERVICE, ...call }),
    });
    return answered(hints, parts);
  } catch (failure) {
    if (!(failure instanceof HelperUnavailableError)) throw failure;
    return { kind: "failed", reason: failure.message };
  }
}

function answered(hints: CompanyHints, parts: StepParts): HelperAnswer {
  const treatment = treatmentOf(hints.confidence, parts.settings.helperConfidenceLines);
  return { kind: "answered", hints, treatment };
}

function hintsEventOf(helper: HelperAnswer) {
  if (helper.kind === "failed") {
    return { name: EventName.HintsUnavailable, reason: helper.reason } as const;
  }
  const { treatment, hints } = helper;
  return { name: EventName.HintsReceived, treatment, confidence: hints.confidence } as const;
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
    const stream: KeptStream = [];
    const chatModel = chatModelKeeping(stream, state.request, parts);
    const message = await chatModel
      .invoke([
        new SystemMessage(state.request.instructions),
        new HumanMessage(state.request.input),
      ])
      .catch((failure: unknown) => {
        throw asModelFailure(failure, number);
      });
    const body = textOf(stream);
    const email = withSalutation(body, state.inputs);
    // HandlerChatModel puts the provider and the model that answered on every message it returns.
    const { provider, model } = message.response_metadata as { provider: string; model: string };
    return { latest: { number, body, email, stream, provider, model } };
  };
}

function chatModelKeeping(stream: KeptStream, request: ModelRequest, parts: StepParts) {
  const where = { runKey: parts.runKey, step: EmailStep.Write };
  return new HandlerChatModel({
    handler: parts.handler,
    requestKind: request.kind,
    listeners: {
      onEvent: (event) => {
        if (isKept(event)) stream.push(event);
        parts.onEvent?.(event);
      },
      onCallFinished: (call) => storeModelCall(parts.recorder, where, call),
    },
  });
}

/** Every condition is run on the whole email; a rejected draft joins the state with its issues. */
export function guardsStep(parts: StepParts) {
  const tell = parts.onEvent ?? (() => {});
  return async ({ latest, inputs }: EmailGraphState): Promise<StateUpdate> => {
    const draft = {
      number: latest.number,
      events: replayOf(latest.stream),
      frame: salutationFrame(inputs),
    };
    const report = await parts.guards.check(draft, tell);
    if (report.passed) return { passed: { number: latest.number } };
    const rejected = {
      number: latest.number,
      text: latest.body,
      issues: report.issues.map(draftIssueOf),
    };
    return { drafts: [rejected] };
  };
}

/** An issue as the prompt shows it to the model: the rule, and the part that broke it with what is wrong. */
function draftIssueOf(issue: GuardsIssue): DraftIssue {
  return { rule: issue.rule, location: `"${issue.excerpt}" ${issue.explanation}` };
}
