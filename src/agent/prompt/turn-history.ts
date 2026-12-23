import type { EmailState, RejectedDraft } from "../email-state.ts";
import { issueValues } from "./issue-values.ts";
import { fillLayout } from "./layout.ts";
import { readPromptText } from "./prompt-texts.ts";

/**
 * The `turn_history` segment: every rejected draft of this run, whole, oldest first, and for
 * each but the latest the issues found in it. The latest draft's issues are the `alert`
 * segment's. Empty, and so left out, before the first draft.
 */

const LAYOUT = readPromptText("turn-history.layout.md");

export function turnHistorySegment(state: EmailState): string {
  if (state.drafts.length === 0) return "";
  const latest = state.drafts.length - 1;
  return fillLayout(LAYOUT, {
    drafts: state.drafts.map((draft, index) => draftValues(draft, index < latest)),
  });
}

function draftValues(draft: RejectedDraft, isFollowedByAnother: boolean) {
  return {
    draft_number: draft.number,
    draft_text: draft.text,
    findings: isFollowedByAnother,
    issues: draft.issues.map(issueValues),
  };
}
