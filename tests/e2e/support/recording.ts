/**
 * A recording: for one end-to-end case, every request the program sent to the model provider and
 * the answer it got, in order, and what the program printed (plans/16-end-to-end-tests.md, Data
 * model). It is written only by a record run, never by hand.
 */
export interface Recording {
  caseName: string;
  recordedAt: string;
  /** The commit the program was run from when it was recorded. */
  commit: string;
  exchanges: RecordedExchange[];
  outcome: RecordedOutcome;
}

/** One request and its answer. No header of either is kept: they carry the key or vary by run. */
export interface RecordedExchange {
  request: RecordedRequest;
  response: RecordedResponse;
}

export interface RecordedRequest {
  method: string;
  /** Below the provider's address, as `/responses`. */
  path: string;
  /** Parsed as JSON. */
  body: unknown;
}

/** A streamed answer has its events; any other has its body. */
export type RecordedResponse =
  | { status: number; contentType: string; events: RecordedEvent[] }
  | { status: number; contentType: string; body: unknown };

/**
 * One block of a server-sent stream: an event, with its name when it had one and its data, parsed
 * as JSON when it is; or a block that carried no data, such as a comment, kept as its text.
 */
export type RecordedEvent = { event?: string; data: unknown } | { comment: string };

/** What one command printed and how it ended, with the parts that vary by run put as placeholders. */
export interface PrintedOutcome {
  exitCode: number | null;
  stdout: string[];
  stderr: string[];
}

/** What the case's last command printed, and for a case of several commands what each before it printed. */
export interface RecordedOutcome extends PrintedOutcome {
  /** For a case of several commands, as a person continues a run: each command before the last, in order. */
  commandsBefore?: PrintedOutcome[];
  /** What the database held of the run, for a case that reads it. */
  storedRun?: unknown;
}
