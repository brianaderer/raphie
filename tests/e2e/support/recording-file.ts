import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { Recording } from "./recording.ts";

/** A secret setting the program was given, by its name, so a refusal can name it. */
export interface NamedSecret {
  name: string;
  value: string;
}

export class RecordingHoldsSecretError extends Error {}
export class NoRecordingError extends Error {}

/** The case's recording, or a refusal that says how to make it. */
export function readRecording(file: string, caseName = ""): Recording {
  if (!existsSync(file)) {
    throw new NoRecordingError(
      `There is no recording for the case "${caseName}" at ${file}. Record it (it needs OPENAI_API_KEY and the network):\n  npm run test:e2e:record -- -t "${caseName}"`,
    );
  }
  return JSON.parse(readFileSync(file, "utf8")) as Recording;
}

/**
 * Writes the recording to a temporary file and moves it into place (AGENTS.md, rule 8.6), unless
 * it holds the value of any secret given; then nothing is written.
 */
export function writeRecording(file: string, recording: Recording, secrets: NamedSecret[]): void {
  const text = `${JSON.stringify(recording, null, 2)}\n`;
  const found = secrets.filter((secret) => secret.value !== "" && text.includes(secret.value));
  if (found.length > 0) {
    const names = found.map((secret) => secret.name).join(", ");
    throw new RecordingHoldsSecretError(
      `The recording for "${recording.caseName}" holds the value of ${names}, so it was not written.`,
    );
  }
  const temporary = `${file}.${process.pid}.writing`;
  writeFileSync(temporary, text);
  renameSync(temporary, file);
}
