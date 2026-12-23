/**
 * The events OpenAI's Responses API streams for one answer, in the shape captured from a real
 * call on 2026-12-23 and cut down to the fields that matter here.
 */

/** One event of the stream. Its `type` names it; the rest depends on the type. */
export type StreamedEvent = { type: string } & Record<string, unknown>;

const RESPONSE_ID = "resp_test";
const MESSAGE_ID = "msg_test";

function responseWith(model: string, fields: object) {
  return {
    id: RESPONSE_ID,
    object: "response",
    created_at: 1798056868,
    model,
    error: null,
    ...fields,
  };
}

function messageOf(text: string) {
  const content = [{ type: "output_text", text, annotations: [], logprobs: [] }];
  return { type: "message", id: MESSAGE_ID, role: "assistant", status: "completed", content };
}

function deltaOf(text: string, index: number): StreamedEvent {
  const where = { item_id: MESSAGE_ID, output_index: 0, content_index: 0 };
  return {
    type: "response.output_text.delta",
    sequence_number: index + 2,
    ...where,
    delta: text,
    logprobs: [],
  };
}

/** The opening events and one delta per piece of text. */
export function eventsUntilTheText(model: string, pieces: readonly string[]): StreamedEvent[] {
  const underWay = responseWith(model, { status: "in_progress", output: [] });
  return [
    { type: "response.created", sequence_number: 0, response: underWay },
    { type: "response.in_progress", sequence_number: 1, response: underWay },
    ...pieces.map(deltaOf),
  ];
}

export interface AnswerUsage {
  /** Input tokens the service served from its prompt cache. */
  cachedTokens?: number;
}

// The usage block as the service reports it, input and output each with its breakdown.
function usageOf({ cachedTokens = 0 }: AnswerUsage) {
  return {
    input_tokens: 20,
    input_tokens_details: { cached_tokens: cachedTokens, cache_write_tokens: 0 },
    output_tokens: 7,
    output_tokens_details: { reasoning_tokens: 0 },
    total_tokens: 27,
  };
}

/** A whole answer whose text arrives in the given pieces. */
export function eventsOfAnAnswer(
  model: string,
  pieces: readonly string[],
  usageReported: AnswerUsage = {},
): StreamedEvent[] {
  const usage = usageOf(usageReported);
  const done = responseWith(model, {
    status: "completed",
    output: [messageOf(pieces.join(""))],
    usage,
  });
  const completed = {
    type: "response.completed",
    sequence_number: pieces.length + 2,
    response: done,
  };
  return [...eventsUntilTheText(model, pieces), completed];
}

/** A stream that opens and then ends in the given final event, carrying the given response fields. */
export function eventsEndingIn(type: string, responseFields: object): StreamedEvent[] {
  const response = responseWith("m", { output: [], ...responseFields });
  return [...eventsUntilTheText("m", []), { type, sequence_number: 2, response }];
}
