import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { type EmailInputs, Tone } from "../agent/email-state.ts";
import { StubScenario } from "../helper-stub/helper-stub.ts";
import { bodyOfEmail } from "./paragraphs.ts";

/**
 * The smoke suite's cases (plans/15-smoke-and-evals.md, The cases): one file per case under
 * evals/cases/, holding the four inputs a person types and, for a case compared with one of the
 * brief's example emails, the name of its sample under evals/samples/; and, for a case whose
 * passes ask the helper's stand-in in place of the configured helper, the stand-in's scenario
 * (src/helper-stub/helper-stub.ts). Only the inputs reach the
 * email graph, by the same path a person's answers do. A sample is a reference text for the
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
  sample?: Sample;
  /** The scenario the helper's stand-in plays for this case's passes; absent for the configured helper. */
  helperStub?: StubScenario;
}

export class UnknownCaseError extends Error {
  constructor(unknown: readonly string[], known: readonly string[]) {
    super(`No case is named ${unknown.join(", ")}. The cases are: ${known.join(", ")}.`);
    this.name = "UnknownCaseError";
  }
}

export class UnknownScenarioError extends Error {
  constructor(caseName: string, scenario: string) {
    const known = Object.values(StubScenario).join(", ");
    super(
      `The case ${caseName} names the helper stand-in's scenario "${scenario}", which does not exist. The scenarios are: ${known}.`,
    );
    this.name = "UnknownScenarioError";
  }
}

const EVALS_FOLDER = fileURLToPath(new URL("../../evals/", import.meta.url));
const CASES_FOLDER = join(EVALS_FOLDER, "cases");
const SAMPLES_FOLDER = join(EVALS_FOLDER, "samples");
const CASE_FILE_ENDING = ".json";

const CASE_FILE = z.object({
  why: z.string().min(1),
  inputs: z.object({
    recipientName: z.string().min(1),
    companyName: z.string().min(1),
    companyDescription: z.string().min(1),
    tone: z.enum(Tone),
  }),
  sample: z.string().min(1).optional(),
  helperStub: z.string().min(1).optional(),
});

/** Every case in the folder, evals/cases/ unless another is given, in the order of their names. */
export function readCases(folder = CASES_FOLDER): SmokeCase[] {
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
  const { why, inputs, sample, helperStub } = CASE_FILE.parse(
    JSON.parse(readFileSync(path, "utf8")),
  );
  const name = basename(path, CASE_FILE_ENDING);
  return {
    name,
    why,
    inputs,
    ...(sample === undefined ? {} : { sample: sampleOf(sample) }),
    ...(helperStub === undefined ? {} : { helperStub: scenarioOf(name, helperStub) }),
  };
}

function scenarioOf(caseName: string, scenario: string): StubScenario {
  const scenarios: readonly string[] = Object.values(StubScenario);
  if (!scenarios.includes(scenario)) throw new UnknownScenarioError(caseName, scenario);
  return scenario as StubScenario;
}

function sampleOf(name: string): Sample {
  const email = readFileSync(join(SAMPLES_FOLDER, name), "utf8").trim();
  return { name, email, body: bodyOfEmail(email) };
}
