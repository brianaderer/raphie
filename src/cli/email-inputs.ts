import { type EmailInputs, Tone } from "../agent/email-state.ts";
import { parsedArguments, UsageError } from "./command.ts";

/**
 * What the person asks write-email for (plans/02-command-line.md, write-email): the four inputs
 * given as options, each checked as a typed answer is, or the key of a run to resume.
 */

export type InputName = keyof EmailInputs;

/** The four inputs in the brief's order, each with its option. */
export const INPUT_OPTIONS: Record<InputName, string> = {
  recipientName: "recipient",
  companyName: "company",
  companyDescription: "description",
  tone: "tone",
};

const RESUME_OPTION = "resume";

export interface EmailRequest {
  /** The inputs given as options; the rest are asked. */
  given: Partial<EmailInputs>;
  /** The key of the run to resume, when one was given. */
  resumeKey?: string;
}

/** An answer, typed or given as an option, that cannot be used, and why. */
export class RefusedAnswerError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "RefusedAnswerError";
  }
}

const TONE_REFUSAL = `The tone is "${Tone.Direct}" or "${Tone.Warm}".`;
const EMPTY_REFUSAL = "An answer is needed.";

/** The value of an input from its answer, trimmed; raises `RefusedAnswerError` when it cannot be used. */
export function inputValueOf<Name extends InputName>(
  name: Name,
  answer: string,
): EmailInputs[Name] {
  const trimmed = answer.trim();
  if (trimmed === "") throw new RefusedAnswerError(EMPTY_REFUSAL);
  if (name !== "tone") return trimmed as EmailInputs[Name];
  return toneNamed(trimmed) as EmailInputs[Name];
}

function toneNamed(answer: string): Tone {
  const tone = Object.values(Tone).find((candidate) => candidate === answer.toLowerCase());
  if (tone === undefined) throw new RefusedAnswerError(TONE_REFUSAL);
  return tone;
}

/** The command's options read and checked; anything written wrong is a `UsageError`. */
export function emailRequestFrom(commandArguments: string[]): EmailRequest {
  const { values, positionals } = parsedArguments(commandArguments, {
    recipient: { type: "string" },
    company: { type: "string" },
    description: { type: "string" },
    tone: { type: "string" },
    resume: { type: "string" },
  });
  if (positionals.length > 0) {
    throw new UsageError(`write-email takes options only, not "${positionals.join(" ")}".`);
  }
  const given = givenInputs(values);
  const resumeKey = values[RESUME_OPTION];
  if (resumeKey === undefined) return { given };
  refuseInputsWithAResume(given);
  return { given, resumeKey: checkedResumeKey(resumeKey) };
}

function givenInputs(values: Record<string, string | undefined>): Partial<EmailInputs> {
  const given: Partial<Record<InputName, string>> = {};
  for (const [name, option] of Object.entries(INPUT_OPTIONS) as [InputName, string][]) {
    const value = values[option];
    if (value !== undefined) given[name] = optionValueOf(name, option, value);
  }
  return given as Partial<EmailInputs>;
}

// There is no person to ask again, so an option that cannot be used stops the command.
function optionValueOf(name: InputName, option: string, value: string): string {
  try {
    return inputValueOf(name, value);
  } catch (error) {
    if (!(error instanceof RefusedAnswerError)) throw error;
    throw new UsageError(`--${option}: ${error.message}`);
  }
}

function refuseInputsWithAResume(given: Partial<EmailInputs>): void {
  const options = Object.keys(given).map((name) => `--${INPUT_OPTIONS[name as InputName]}`);
  if (options.length === 0) return;
  throw new UsageError(
    `--${RESUME_OPTION} takes no input option (${options.join(", ")}): a run's inputs are saved with it and cannot change.`,
  );
}

function checkedResumeKey(resumeKey: string): string {
  const trimmed = resumeKey.trim();
  if (trimmed === "") throw new UsageError(`--${RESUME_OPTION} needs a run's key.`);
  return trimmed;
}
