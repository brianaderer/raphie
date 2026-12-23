import { type EmailState, Tone } from "../email-state.ts";
import { readPromptText } from "./prompt-texts.ts";

/** The `tone` segment: one of two fixed texts, by the tone the person chose. */

const TONE_TEXTS: Record<Tone, string> = {
  [Tone.Direct]: readPromptText("tone-direct.md"),
  [Tone.Warm]: readPromptText("tone-warm.md"),
};

export function toneSegment(state: EmailState): string {
  return TONE_TEXTS[state.inputs.tone];
}
