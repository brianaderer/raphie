import type { Checkpointed } from "./checkpointed-run.ts";
import type { Checkpointer } from "./checkpointer.ts";
import { EMAIL_GRAPH, emailHistory, emailOf, emailStoppedAt } from "./email-graph.ts";
import { HELLO_GRAPH, helloAnswerOf, helloHistory, helloStoppedAt } from "./hello.ts";

/**
 * What a run's checkpoints say, read with the graph that made them, whichever it was: the run's
 * record names its graph (plans/11-checkpointer.md). Reading runs no step and calls nothing.
 */
export interface SavedRun {
  /** The run's checkpoints, oldest first, each with the step whose result it holds. */
  history(): Promise<Checkpointed[]>;
  /** What a finished run made: the hello graph's answer, or the email graph's email. */
  result(): Promise<string>;
  /** The step a run that stopped part-way was on. */
  stoppedAt(): Promise<string>;
}

interface GraphReading {
  history(runKey: string, reading: { checkpointer: Checkpointer }): Promise<Checkpointed[]>;
  result(runKey: string, reading: { checkpointer: Checkpointer }): Promise<string>;
  stoppedAt(runKey: string, reading: { checkpointer: Checkpointer }): Promise<string>;
}

const READING_OF_EACH_GRAPH: Record<string, GraphReading> = {
  [HELLO_GRAPH]: { history: helloHistory, result: helloAnswerOf, stoppedAt: helloStoppedAt },
  [EMAIL_GRAPH]: { history: emailHistory, result: emailOf, stoppedAt: emailStoppedAt },
};

/** The run, to be read with its graph's own reading. A graph this program has not raises UnknownGraphError. */
export function savedRun(
  run: { runKey: string; graph: string },
  checkpointer: Checkpointer,
): SavedRun {
  const reading = READING_OF_EACH_GRAPH[run.graph];
  if (reading === undefined) throw new UnknownGraphError(run);
  const parts = { checkpointer };
  return {
    history: () => reading.history(run.runKey, parts),
    result: () => reading.result(run.runKey, parts),
    stoppedAt: () => reading.stoppedAt(run.runKey, parts),
  };
}

/** The run's record names a graph this program does not have. */
export class UnknownGraphError extends Error {
  constructor(run: { runKey: string; graph: string }) {
    super(
      `The run ${run.runKey} was made by the graph "${run.graph}", which this program does not have.`,
    );
    this.name = "UnknownGraphError";
  }
}
