import { treatmentOf } from "../../../src/agent/confidence.ts";
import {
  type CompanyHints,
  type DraftIssue,
  type EmailState,
  type HelperAnswer,
  type RejectedDraft,
  Tone,
} from "../../../src/agent/email-state.ts";

/** States for the prompt's tests, in the shapes the email graph will hand the prompt step. */

export const CONFIDENCE_LINES = { high: 0.7, low: 0.4 };

export const HINTS: CompanyHints = {
  vertical: "igaming",
  companyType: "b2b_platform",
  operatingRegions: ["US", "CA"],
  supportMotion: "high_volume",
  isCryptoRelated: true,
  kycAmlIntensity: "high",
  confidence: 0.85,
};

/** Each hint as the model is to read it: plain words, not the helper's codes. */
export const HINT_WORDS = {
  vertical: "iGaming",
  companyType: "B2B platform",
  operatingRegions: "US, CA",
  supportMotion: "high volume",
  isCryptoRelated: "yes",
  kycAmlIntensity: "high",
};
export const BROAD_HINT_WORDS = [HINT_WORDS.vertical, HINT_WORDS.companyType];
export const SPECIFIC_HINT_WORDS = [
  HINT_WORDS.operatingRegions,
  HINT_WORDS.supportMotion,
  HINT_WORDS.isCryptoRelated,
];

export function firstDraftState(overrides: Partial<EmailState> = {}): EmailState {
  return {
    inputs: {
      recipientName: "Jordan Quill",
      companyName: "Quillbet Exchange",
      companyDescription: "An exchange with many settlement questions on weekend fixtures",
      tone: Tone.Direct,
    },
    helper: answered(HINTS),
    drafts: [],
    ...overrides,
  };
}

export function withConfidence(confidence: number | undefined): EmailState {
  return firstDraftState({ helper: answered({ ...HINTS, confidence }) });
}

/** The helper's answer as the hints step keeps it: with the treatment its confidence earns. */
export function answered(hints: CompanyHints): HelperAnswer {
  return { kind: "answered", hints, treatment: treatmentOf(hints.confidence, CONFIDENCE_LINES) };
}

export function issue(rule: string, location: string): DraftIssue {
  return { rule, location };
}

export function draft(number: number, ...issues: DraftIssue[]): RejectedDraft {
  return { number, text: `body text of draft ${number}\n\nwith a second paragraph`, issues };
}

export function afterDrafts(...drafts: RejectedDraft[]): EmailState {
  return { ...firstDraftState(), drafts };
}
