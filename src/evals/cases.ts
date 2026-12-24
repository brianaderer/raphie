import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { type EmailInputs, Tone } from "../agent/email-state.ts";
import { SCENARIOS, type StandInScenario } from "../helper-stand-in/scenarios.ts";
import { bodyOfEmail } from "./paragraphs.ts";

/**
 * The smoke suite's cases (plans/15-smoke-and-evals.md, The cases): one file per case under
 * evals/cases/, holding the four inputs a person types, the scenario the helper's stand-in plays
 * for it (plans/06-helper-stub.md) and, for a case compared with one of the brief's example
 * emails, the name of its sample under evals/samples/. Only the inputs reach the email graph, by
 * the same path a person's answers do, and the hints reach it from the stand-in as from a helper. A sample is a reference text for the
 * scores and never enters a prompt (AGENTS.md, rule 9).
 */

export interface Sample {
  name: string;
  /** The brief's output email whole, greeting and sign-off included. */
  email: string;
  body: string;
}

export interface SmokeCase {
  name: string;
  /** Why the case exists, for the report. */
  why: string;
  inputs: EmailInputs;
  /** The answer the helper's stand-in plays on every pass of the case. */
  helperScenario: StandInScenario;
  sample?: Sample;
}

export class UnknownCaseError extends Error {
  constructor(unknown: readonly string[], known: readonly string[]) {
    super(`No case is named ${unknown.join(", ")}. The cases are: ${known.join(", ")}.`);
    this.name = "UnknownCaseError";
  }
}

const EVALS_FOLDER = fileURLToPath(new URL("../../evals/", import.meta.url));
const CASES_FOLDER = join(EVALS_FOLDER, "cases");
const SAMPLES_FOLDER = join(EVALS_FOLDER, "samples");
const CASE_FILE_ENDING = ".json";

const CASE_FILE = z.object({
  why: z.string().min(1),
  helperScenario: z
    .string({ error: `helperScenario must name one of: ${SCENARIOS.join(", ")}` })
    .refine((scenario) => SCENARIOS.includes(scenario), {
      error: `helperScenario must name one of: ${SCENARIOS.join(", ")}`,
    }),
  inputs: z.object({
    recipientName: z.string().min(1),
    companyName: z.string().min(1),
    companyDescription: z.string().min(1),
    tone: z.enum(Tone),
  }),
  sample: z.string().min(1).optional(),
});

/** Every case in the folder (evals/cases/ unless another is given), in the order of their names. */
export function readCases(folder: string = CASES_FOLDER): SmokeCase[] {
  return readdirSync(folder)
    .filter((file) => file.endsWith(CASE_FILE_ENDING))
    .sort()
    .map((file) => caseOf(join(folder, file)));
}

/** The cases named, in the order named; every case when none is. */
export function chosenCases(
  cases: readonly SmokeCase[],
  names: readonly string[] | undefined,
): SmokeCase[] {
  if (names === undefined) return [...cases];
  const known = cases.map((each) => each.name);
  const unknown = names.filter((name) => !known.includes(name));
  if (unknown.length > 0) throw new UnknownCaseError(unknown, known);
  return names.flatMap((name) => cases.filter((each) => each.name === name));
}

function caseOf(path: string): SmokeCase {
  const file = CASE_FILE.parse(JSON.parse(readFileSync(path, "utf8")));
  const stated = {
    name: basename(path, CASE_FILE_ENDING),
    why: file.why,
    inputs: file.inputs,
    helperScenario: file.helperScenario as StandInScenario,
  };
  return file.sample === undefined ? stated : { ...stated, sample: sampleOf(file.sample) };
}

function sampleOf(name: string): Sample {
  const email = readFileSync(join(SAMPLES_FOLDER, name), "utf8").trim();
  return { name, email, body: bodyOfEmail(email) };
}
