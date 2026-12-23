import { EventName, type RequestEvent } from "../events/events.ts";

/**
 * A draft's stream, kept: the events of the model request that the guards read (each piece of
 * text, then how the request ended), in the order they arrived. The write step keeps it in the
 * state, so the guards step reads the stream the model sent, and reads it again unchanged on a
 * resume, without the model being asked twice.
 */
export type KeptStream = RequestEvent[];

const EVENTS_THE_GUARDS_READ: ReadonlySet<EventName> = new Set([
  EventName.Token,
  EventName.RequestSucceeded,
  EventName.RequestFailed,
]);

/** Whether the event belongs in a kept stream. */
export function isKept(event: RequestEvent): boolean {
  return EVENTS_THE_GUARDS_READ.has(event.name);
}

/** The text the stream carried, in the order it arrived. */
export function textOf(stream: KeptStream): string {
  return stream.map((event) => (event.name === EventName.Token ? event.text : "")).join("");
}

/** The kept events again, as the stream the guards take. */
export async function* replayOf(stream: KeptStream): AsyncIterable<RequestEvent> {
  yield* stream;
}
