import type { DraftIssue } from "../email-state.ts";

/** An issue as the `turn_history` and `alert` layouts name its parts. */
export function issueValues(issue: DraftIssue) {
  return { issue_rule: issue.rule, issue_location: issue.location };
}
