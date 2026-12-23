import { readPromptText } from "./prompt-texts.ts";
import type { Segment } from "./segment.ts";

/** The `instruction` segment: a fixed text, the same on every request (plans/10-agent.md). */

const INSTRUCTION_TEXT = readPromptText("instruction.md");

export const instructionSegment: Segment = () => INSTRUCTION_TEXT;
