import { randomUUID } from "node:crypto";
import type { Checkpointer } from "../../src/agent/checkpointer.ts";
import { type EmailParts, writeEmail } from "../../src/agent/email-graph.ts";
import { type EmailInputs, Tone } from "../../src/agent/email-state.ts";
import { Alerter } from "../../src/alerts/alerter.ts";
import type { RequestPolicy } from "../../src/config/config.ts";
import type { Database } from "../../src/database/database.ts";
import { RunRecorder } from "../../src/database/recorder.ts";
import { GoToMarketHelper } from "../../src/helper/helper-client.ts";
import { createRequester } from "../../src/requester/requester.ts";
import { type LocalServer, type Reply, replyWith, replyWithEvents } from "./local-server.ts";
import { handlerAgainst } from "./model-handler.ts";
import { embeddingsAnswer } from "./openai-embeddings.ts";
import { eventsOfAnAnswer } from "./openai-stream.ts";
import { RememberingChannel } from "./remembering-channel.ts";

/** What the email graph's tests drive it with: real servers on this machine, the real database. */

export const INPUTS: EmailInputs = {
  recipientName: "Jordan Quill",
  companyName: "Riverline Sportsbook",
  companyDescription: "A sportsbook with many settlement questions on weekend fixtures",
  tone: Tone.Direct,
};

/** The four inputs as the write-email command's options, so it runs without asking. */
export const INPUT_OPTIONS = [
  "--recipient",
  INPUTS.recipientName,
  "--company",
  INPUTS.companyName,
  "--description",
  INPUTS.companyDescription,
  "--tone",
  INPUTS.tone,
];

export const HIGH_CONFIDENCE_HINTS = {
  vertical: "igaming",
  companyType: "operator",
  operatingRegions: ["US"],
  supportMotion: "high_volume",
  isCryptoRelated: false,
  kycAmlIntensity: "high",
  confidence: 0.85,
};

/** A body that keeps all six rules, even with the greeting and the sign-off round it. */
export const PASSING_BODY =
  "Riverline handles a lot of settlement questions on busy weekends.\n\n" +
  "Raphie can take the routine ones so your agents keep the hard cases.\n\n" +
  "Would a short call next week suit you?";
/** Breaks one rule: the word "fantastic". */
export const FANTASTIC_BODY =
  "Your team does fantastic work on settlement questions.\n\n" +
  "Raphie can take the routine ones.\n\nCould we talk next week?";
/** Breaks one other rule: an em dash. */
export const EM_DASH_BODY =
  "Settlement questions pile up on weekends \u2014 every sportsbook sees it.\n\n" +
  "Raphie can take the routine ones.\n\nCould we talk next week?";

export const QUICK_HELPER_POLICY: RequestPolicy = {
  attemptTimeoutMs: 1_000,
  maxAttempts: 3,
  totalBudgetMs: 3_000,
  firstBackoffMs: 5,
};
const HELPER_SLOW_ALERT_MS = 2_000;
export const SETTINGS = { maxDrafts: 3, helperConfidenceLines: { high: 0.7, low: 0.4 } };

/** The model's answer, streamed in two pieces so the guards see more than one token. */
export function modelWriting(body: string): Reply {
  const middle = Math.floor(body.length / 2);
  return replyWithEvents(eventsOfAnAnswer("m", [body.slice(0, middle), body.slice(middle)]));
}

/** A completed answer that holds no text. */
export const MODEL_ANSWERING_NOTHING = replyWithEvents(eventsOfAnAnswer("m", []));
export const MODEL_UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
export const HELPER_ANSWERING = replyWith(200, HIGH_CONFIDENCE_HINTS);
export const HELPER_UNAVAILABLE = replyWith(503, { error: "unavailable" });

export const EMBEDDING_MODEL = "text-embedding-3-small";
/**
 * The four vectors of the alignment score's one request: the body, the tone asked for, the other
 * tone, the company's details. The body is (3, 4): 3/5 of the way to the first tone, 4/5 to the
 * other, and 24/25 to the company's details at (4, 3).
 */
export const EMBEDDINGS_ANSWER = embeddingsAnswer(EMBEDDING_MODEL, [
  [3, 4],
  [1, 0],
  [0, 1],
  [4, 3],
]);
export const EMBEDDINGS_ANSWERING = replyWith(200, EMBEDDINGS_ANSWER);
export const TONE_ALIGNMENT = 3 / 5 - 4 / 5;
export const INPUT_OUTPUT_CORRELATION = 24 / 25;
export const EMBEDDINGS_UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });

export interface EmailGraphRig {
  database: Database;
  checkpointer: Checkpointer;
  logFolder: string;
  model: LocalServer;
  helper: LocalServer;
  /** Answers the alignment score's embeddings request, apart from the model that writes. */
  embeddings: LocalServer;
}

/** The parts of one run, built against the rig's servers, with every event kept. */
export function partsAgainst(rig: EmailGraphRig, overrides: Partial<EmailParts> = {}) {
  const { handler, logger } = handlerAgainst(rig.model, rig.logFolder);
  const events: { name: string }[] = [];
  const parts: EmailParts = {
    handler,
    embedder: handlerAgainst(rig.embeddings, rig.logFolder).handler,
    helper: new GoToMarketHelper({
      requester: createRequester({ logger, policy: QUICK_HELPER_POLICY }),
      alerter: new Alerter([new RememberingChannel()], logger),
      url: rig.helper.url,
      slowAlertMs: HELPER_SLOW_ALERT_MS,
    }),
    recorder: new RunRecorder(rig.database, []),
    checkpointer: rig.checkpointer,
    settings: SETTINGS,
    onEvent: (event) => events.push(event),
    ...overrides,
  };
  return { parts, events };
}

export function newRun(inputs: EmailInputs = INPUTS) {
  return { runKey: randomUUID(), inputs };
}

export function runAgainst(rig: EmailGraphRig, overrides: Partial<EmailParts> = {}) {
  const { parts, events } = partsAgainst(rig, overrides);
  const run = newRun();
  return { run, parts, events, write: () => writeEmail(run, parts) };
}

/** What the model was sent in its nth request, as the provider's body. */
export function modelRequestBody(
  model: LocalServer,
  index: number,
): { input: string; instructions: string } {
  return JSON.parse(model.received[index]?.body ?? "{}");
}
