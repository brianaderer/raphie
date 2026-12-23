import { readPromptText } from "./prompt-texts.ts";
import type { Segment } from "./segment.ts";

/** The `voice` segment: a fixed text, the same on every request (plans/10-agent.md). */

const VOICE_TEXT = readPromptText("voice.md");

export const voiceSegment: Segment = () => VOICE_TEXT;
