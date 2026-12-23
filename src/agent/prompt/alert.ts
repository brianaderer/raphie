import type { EmailState } from "../email-state.ts";
import { issueValues } from "./issue-values.ts";
import { fillLayout } from "./layout.ts";
import { readPromptText } from "./prompt-texts.ts";

/**
 * The `alert` segment: what the guards reported on the latest rejected draft, passed back to
 * the model. Empty, and so left out, before the first draft. It is the last thing sent, since it
 * is replaced on every rewrite (the caching decisions in ./email-prompt.ts).
 */

const LAYOUT = readPromptText("alert.layout.md");

export function alertSegment(state: EmailState): string {
  const latest = state.drafts.at(-1);
  if (latest === undefined) return "";
  return fillLayout(LAYOUT, {
    draft_number: latest.number,
    issues: latest.issues.map(issueValues),
  });
}
