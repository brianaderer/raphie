import type { EmailState } from "../email-state.ts";

/** A segment of the email prompt: its text, built from the graph's state alone. */
export type Segment = (state: EmailState) => string;
