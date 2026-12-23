import { readPromptText } from "./prompt-texts.ts";
import type { Segment } from "./segment.ts";

/** The `background` segment: a fixed text, the same on every request (plans/10-agent.md). */

const BACKGROUND_TEXT = readPromptText("background.md");

export const backgroundSegment: Segment = () => BACKGROUND_TEXT;
