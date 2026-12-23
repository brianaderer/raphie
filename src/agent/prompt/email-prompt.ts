import type { ConfidenceLines } from "../../config/config.ts";
import type { ModelRequest } from "../../model/provider.ts";
import type { EmailState } from "../email-state.ts";
import { AVAILABLE_TOOLS, toolsSegment } from "../tools/tools.ts";
import { alertSegment } from "./alert.ts";
import { backgroundSegment } from "./background.ts";
import { companyInfoSegment } from "./company-info.ts";
import { emailFormSegment } from "./email-form.ts";
import { identitySegment } from "./identity.ts";
import { instructionSegment } from "./instruction.ts";
import type { Segment } from "./segment.ts";
import { toneSegment } from "./tone.ts";
import { turnHistorySegment } from "./turn-history.ts";
import { voiceSegment } from "./voice.ts";

/**
 * Builds the email prompt: the request's instructions and its input, from the graph's state.
 *
 * The caching decisions (plans/10-agent.md, Caching; also docs/architecture/agent.md). A
 * provider reuses its work on the opening of a prompt it has seen before, and charges less for
 * that part, but only for an opening that is byte for byte the same as an earlier one. So each
 * decision keeps the opening the same for as long as possible.
 *
 * 1. The segments are sent in the order of how often they change, not the order they are named
 *    in: identity, voice, email_form, background, instruction, tools, then tone, company_info,
 *    turn_history, alert. The first six never change between runs; the rest change more often
 *    the later they come.
 * 2. The first six are the request's instructions and the last four its input. That is the
 *    split the request handler already makes (plans/07-agentic-request-handler.md), and the
 *    instructions are sent first, so the fixed part is always the opening.
 * 3. tone is the first thing that varies. It has two values, so across all runs there are two
 *    openings in use, one per tone, and every run of a tone shares its opening up to the
 *    company's details.
 * 4. turn_history only ever grows, and alert comes last. A rewrite is the request most likely to
 *    meet a warm cache: it follows the previous request within seconds and is identical to it up
 *    to the history. alert is replaced on every rewrite, so it is sent last and nothing after it
 *    is lost. A third draft's request matches the second's to the end of the first draft's text.
 * 5. Nothing that varies is written into a fixed segment: no name, no date, no run key, no hint.
 *    A fixed segment is a constant text, read once from src/agent/prompts/.
 * 6. Segments are joined the same way every time: each trimmed of the space around it, then
 *    joined by one blank line, in the same order; an empty segment (tools today, and
 *    turn_history and alert on a first draft) is left out, leaving no blank line behind.
 *
 * Two more decisions are not made here: requests of one kind carry one cache key, and the
 * count of input tokens served from the cache is read from each response and kept with the
 * attempt. Both belong to the request handler and its providers.
 */

const INSTRUCTION_SEGMENTS: readonly Segment[] = [
  identitySegment,
  voiceSegment,
  emailFormSegment,
  backgroundSegment,
  instructionSegment,
  () => toolsSegment(AVAILABLE_TOOLS),
];

const SEGMENT_SEPARATOR = "\n\n";

/** One kind for every draft of every run, so a caching provider groups them all together. */
const EMAIL_REQUEST_KIND = "email-draft";

export function buildEmailPrompt(state: EmailState, lines: ConfidenceLines): ModelRequest {
  const inputSegments: readonly Segment[] = [
    toneSegment,
    (stateNow) => companyInfoSegment(stateNow, lines),
    turnHistorySegment,
    alertSegment,
  ];
  return {
    kind: EMAIL_REQUEST_KIND,
    instructions: joinSegments(INSTRUCTION_SEGMENTS, state),
    input: joinSegments(inputSegments, state),
  };
}

function joinSegments(segments: readonly Segment[], state: EmailState): string {
  const texts = segments.map((segment) => segment(state).trim());
  return texts.filter((text) => text !== "").join(SEGMENT_SEPARATOR);
}
