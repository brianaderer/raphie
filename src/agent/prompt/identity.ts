import { readPromptText } from "./prompt-texts.ts";
import type { Segment } from "./segment.ts";

/** The `identity` segment: a fixed text, the same on every request (plans/10-agent.md). */

const IDENTITY_TEXT = readPromptText("identity.md");

export const identitySegment: Segment = () => IDENTITY_TEXT;
