import type { CompanyHints } from "../helper/helper-client.ts";
import type { HintTreatment } from "./confidence.ts";

export type { CompanyHints };

/**
 * The email graph's state (plans/10-agent.md, Data model): what is carried from step to step and
 * what the checkpointer saves. Every segment of the prompt is built from it alone, so a prompt
 * built after a resume is the same prompt. It holds no secret.
 */

export enum Tone {
  Direct = "direct",
  Warm = "warm",
}

/** What the person typed. */
export interface EmailInputs {
  recipientName: string;
  companyName: string;
  companyDescription: string;
  tone: Tone;
}

/**
 * What the helper answered, with the treatment its confidence earned when it answered. The
 * treatment is kept so that a resumed run builds the same prompt even if the confidence lines
 * have changed since. A run whose helper failed has none: it ends there, with no email.
 */
export interface HelperAnswer {
  hints: CompanyHints;
  treatment: HintTreatment;
}

/** One rule a draft broke, and the part of the draft that broke it (plans/12-guards.md). */
export interface DraftIssue {
  rule: string;
  location: string;
}

/** A draft the guards rejected: its number from 1, the body as streamed, and every issue. */
export interface RejectedDraft {
  number: number;
  text: string;
  issues: DraftIssue[];
}

export interface EmailState {
  inputs: EmailInputs;
  helper: HelperAnswer;
  /** Oldest first. Empty before the first draft. */
  drafts: RejectedDraft[];
}
