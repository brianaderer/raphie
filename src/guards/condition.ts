import type { GuardsIssue } from "../events/events.ts";

/**
 * One of the rules for the email, as code: a name, the rule in the brief's words, and a check.
 * The check is handed the whole email (the draft with the program's greeting and sign-off) and
 * the draft as the model wrote it; the brief's six read the whole email. A condition imports no
 * model package and makes no request (plans/12-guards.md, Edge contracts).
 */
export interface Condition {
  name: string;
  rule: string;
  check(email: string, draft: string): Promise<Verdict>;
}

/** A condition that reads the whole email alone, as each of the brief's six does. */
export interface WholeEmailCondition extends Condition {
  check(email: string): Promise<Verdict>;
}

/** What one condition found in one email. It passed when it found no issue. */
export interface Verdict {
  condition: string;
  passed: boolean;
  issues: GuardsIssue[];
}

export function verdictOf(condition: Condition, issues: GuardsIssue[]): Verdict {
  return { condition: condition.name, passed: issues.length === 0, issues };
}

export function issueOf(condition: Condition, excerpt: string, explanation: string): GuardsIssue {
  return { condition: condition.name, rule: condition.rule, excerpt, explanation };
}
