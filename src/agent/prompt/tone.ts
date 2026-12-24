import { type EmailState, Tone } from "../email-state.ts";
import { readPromptText } from "./prompt-texts.ts";

/** The `tone` segment: one of two fixed texts, by the tone the person chose. */

const TONE_TEXTS: Record<Tone, string> = {
  [Tone.Direct]: readPromptText("tone-direct.md"),
  [Tone.Warm]: readPromptText("tone-warm.md"),
};

export function toneSegment(state: EmailState): string {
  return toneText(state.inputs.tone);
}

/** The segment's text for the tone named, as a run of that tone is sent it. */
export function toneText(tone: Tone): string {
  return TONE_TEXTS[tone];
}
