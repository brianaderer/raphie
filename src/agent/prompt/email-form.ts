import { readPromptText } from "./prompt-texts.ts";
import type { Segment } from "./segment.ts";

/**
 * The `email_form` segment: the form every email has, whatever its recipient or tone. A fixed
 * text, the same on every request (plans/10-agent.md).
 */

const EMAIL_FORM_TEXT = readPromptText("email-form.md");

export const emailFormSegment: Segment = () => EMAIL_FORM_TEXT;
