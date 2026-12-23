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

/** The helper's answer, in its own codes. A field it did not return is left out. */
export interface CompanyHints {
  vertical?: string;
  companyType?: string;
  operatingRegions?: string[];
  supportMotion?: string;
  isCryptoRelated?: boolean;
  kycAmlIntensity?: string;
  confidence?: number;
}

/** The helper answered, or failed after the requester's retries and the run goes on without it. */
export type HelperAnswer =
  { kind: "answered"; hints: CompanyHints } | { kind: "failed"; reason: string };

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
