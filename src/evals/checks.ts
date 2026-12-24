import type { EmailInputs } from "../agent/email-state.ts";
import { EmailStep } from "../agent/email-steps.ts";
import { firstNameOf } from "../agent/salutation.ts";
import { AttemptOutcomeKind } from "../events/events.ts";
import { paragraphsOf } from "./paragraphs.ts";

/**
 * The checks the suite runs on every email beside the guards (plans/15-smoke-and-evals.md,
 * Known checks), each in plain code. They report; none of them holds an email back.
 */

export interface CheckResult {
  name: string;
  passed: boolean;
  /** What was found, in a few words, so a failure can be read without the code. */
  detail: string;
}

export interface EmailToCheck {
  /** As a person sees it: greeting, body and sign-off. */
  email: string;
  /** What the model wrote. */
  body: string;
  inputs: EmailInputs;
}

/** What the record check needs of one stored attempt (src/database/recorder.ts). */
export interface StoredCall {
  step: string;
  outcome: string;
  requestKey: string;
}

// The body the agent is told to write (plans/10-agent.md): introduction, problems, call to action.
const PARAGRAPHS_WANTED = 3;
const SALUTATION_LINE_END = ",";
const SENDER = "Raphie";

export function checksOf(email: EmailToCheck): CheckResult[] {
  return [
    recipientNameCheck(email),
    companyNameCheck(email),
    paragraphCountCheck(email.body),
    closingQuestionCheck(email.body),
    noSalutationCheck(email.body),
  ];
}

function recipientNameCheck({ email, inputs }: EmailToCheck): CheckResult {
  const firstName = firstNameOf(inputs.recipientName);
  const greeting = email.split("\n")[0] ?? "";
  const passed = containsWord(greeting, firstName);
  return {
    name: "C6: the recipient's first name is in the greeting",
    passed,
    detail: passed ? `"${firstName}" greeted` : `"${firstName}" not in "${greeting}"`,
  };
}

function companyNameCheck({ body, inputs }: EmailToCheck): CheckResult {
  const fullName = inputs.companyName.trim();
  const shortForm = fullName.split(/\s+/)[0] ?? fullName;
  const named = [fullName, shortForm].find((name) => containsWord(body, name));
  return {
    name: "C7: the company's name, or its first word, is in the body",
    passed: named !== undefined,
    detail: named === undefined ? `neither "${fullName}" nor "${shortForm}"` : `"${named}" named`,
  };
}

function paragraphCountCheck(body: string): CheckResult {
  const count = paragraphsOf(body).length;
  return {
    name: "three paragraphs: introduction, the company's problems, the call to action",
    passed: count === PARAGRAPHS_WANTED,
    detail: `${count} paragraphs`,
  };
}

function closingQuestionCheck(body: string): CheckResult {
  const passed = body.trim().endsWith("?");
  return {
    name: "C10, a hint only: the body ends with a question",
    passed,
    detail: passed ? "ends with a question" : "ends without a question mark",
  };
}

// By shape, as src/agent/salutation.ts recognises one: a short line ending in a comma.
function noSalutationCheck(body: string): CheckResult {
  const lines = body
    .trim()
    .split("\n")
    .map((line) => line.trim());
  const opensWithOne = lines[0]?.endsWith(SALUTATION_LINE_END) ?? false;
  const closing = lines.slice(-2);
  const closesWithOne =
    closing.some((line) => line.endsWith(SALUTATION_LINE_END)) || lines.at(-1) === SENDER;
  const detail = opensWithOne
    ? "opens with a greeting"
    : closesWithOne
      ? "closes with a sign-off"
      : "none";
  return {
    name: "no salutation from the model: the body neither greets nor signs off",
    passed: !opensWithOne && !closesWithOne,
    detail,
  };
}

/** AGENTS.md, rule 9.6: the helper's call and one answered writing call per draft are stored. */
export function recordCheckOf(responses: readonly StoredCall[], drafts: number): CheckResult {
  const helperCalls = responses.filter((response) => response.step === EmailStep.Hints).length;
  const answeredWrites = new Set(
    responses
      .filter(
        (response) =>
          response.step === EmailStep.Write && response.outcome === AttemptOutcomeKind.Answered,
      )
      .map((response) => response.requestKey),
  ).size;
  return {
    name: "the record is whole: every call the run made is stored under its run key",
    passed: helperCalls > 0 && answeredWrites === drafts,
    detail: `${helperCalls} helper attempt(s), ${answeredWrites} answered writing call(s) for ${drafts} draft(s)`,
  };
}

function containsWord(text: string, word: string): boolean {
  if (word === "") return false;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "iu").test(text);
}
