import { type EmailInputs, Tone } from "../agent/email-state.ts";
import { parsedArguments, UsageError } from "./command.ts";

/**
 * What the person asks write-email for (plans/02-command-line.md, write-email): the four inputs
 * given as options, each checked as a typed answer is. A run is resumed with `resume`, not here.
 */

export type InputName = keyof EmailInputs;

/** The four inputs in the brief's order, each with its option. */
export const INPUT_OPTIONS: Record<InputName, string> = {
  recipientName: "recipient",
  companyName: "company",
  companyDescription: "description",
  tone: "tone",
};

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

/**
 * The inputs given as options, read and checked; the rest are asked. Anything written wrong,
 * an option the command does not have among them, is a `UsageError`.
 */
export function inputsGivenIn(commandArguments: string[]): Partial<EmailInputs> {
  const { values, positionals } = parsedArguments(commandArguments, {
    recipient: { type: "string" },
    company: { type: "string" },
    description: { type: "string" },
    tone: { type: "string" },
  });
  if (positionals.length > 0) {
    throw new UsageError(`write-email takes options only, not "${positionals.join(" ")}".`);
  }
  return givenInputs(values);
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
