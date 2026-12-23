import type { Environment } from "../../../src/config/config.ts";

/**
 * The three paths of the end-to-end tests (plans/16-end-to-end-tests.md): cold replays the
 * recordings, hot calls the real models, record is a hot run that rewrites the recordings.
 */
export enum EndToEndMode {
  Cold = "cold",
  Hot = "hot",
  Record = "record",
}

/** The path chosen, and for hot and record the key the program is to be handed. */
export interface EndToEndPath {
  mode: EndToEndMode;
  apiKey?: string;
}

export class EndToEndModeError extends Error {}

const MODE_VARIABLE = "E2E_MODE";
const KEY_VARIABLE = "OPENAI_API_KEY";
// Set by GitHub's runners, and by most others, on every job.
const CI_VARIABLE = "CI";
const MODES = Object.values(EndToEndMode) as string[];

/** Reads the path from the environment; refuses hot and record in CI or without a key. */
export function readEndToEndPath(environment: Environment): EndToEndPath {
  const mode = readMode(environment);
  if (mode === EndToEndMode.Cold) return { mode };
  return { mode, apiKey: readKeyForLiveCalls(environment, mode) };
}

function readMode(environment: Environment): EndToEndMode {
  const value = environment[MODE_VARIABLE] || EndToEndMode.Cold;
  if (!MODES.includes(value)) {
    throw new EndToEndModeError(
      `${MODE_VARIABLE} is "${value}". It is one of cold, hot or record.`,
    );
  }
  return value as EndToEndMode;
}

function readKeyForLiveCalls(environment: Environment, mode: EndToEndMode): string {
  if (environment[CI_VARIABLE] !== undefined) {
    throw new EndToEndModeError(
      `The ${mode} path calls real models and never runs in CI. CI runs the cold path.`,
    );
  }
  const key = environment[KEY_VARIABLE]?.trim();
  if (!key) throw new EndToEndModeError(`The ${mode} path needs ${KEY_VARIABLE} to be set.`);
  return key;
}
