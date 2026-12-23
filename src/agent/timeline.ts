import type { Checkpointed } from "./checkpointed-run.ts";
import { type HelloParts, helloHistory } from "./hello.ts";

/**
 * A run's timeline, rebuilt from its key alone (plans/11-checkpointer.md, "Time on every
 * record"): from the run's start to its end, each step with the time it took, and each call
 * with when it was sent and answered. Every time is UTC to the millisecond, from one clock, the
 * program's, taken when the thing happened.
 */

export interface TimedStep {
  /** The step whose result the checkpoint at its end holds; or the time before the first, or after the last. */
  name: string;
  startedAt: Date;
  endedAt: Date;
  durationMs: number;
}

export interface TimedCall {
  step: string;
  attempt: number;
  sentAt: Date;
  answeredAt: Date;
}

export interface Timeline {
  startedAt: Date;
  finishedAt: Date;
  steps: TimedStep[];
  calls: TimedCall[];
}

/** From the run's start to its first checkpoint, which holds only the input: recording the run. */
export const STARTING = "starting";
/** From the last checkpoint to the run's end: recording how it ended. */
export const FINISHING = "finishing";

export class RunNotFinishedError extends Error {
  constructor(runKey: string) {
    super(`The run ${runKey} has not finished, so its timeline has no end.`);
    this.name = "RunNotFinishedError";
  }
}

export async function timelineOf(runKey: string, parts: HelloParts): Promise<Timeline> {
  const run = await parts.recorder.runOf(runKey);
  if (run.finishedAt === null) throw new RunNotFinishedError(runKey);
  const checkpoints = await helloHistory(runKey, parts);
  const responses = await parts.recorder.responsesOf(runKey);
  return {
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    steps: stepsBetween(run.startedAt, checkpoints, run.finishedAt),
    calls: responses.map(({ step, attempt, sentAt, answeredAt }) => ({
      step,
      attempt,
      sentAt,
      answeredAt,
    })),
  };
}

/** Each span of time is named for what it produced: the checkpoint, or the run's end, at its end. */
function stepsBetween(startedAt: Date, checkpoints: Checkpointed[], finishedAt: Date): TimedStep[] {
  const [input, ...afterSteps] = checkpoints;
  if (input === undefined) return [timed(STARTING, startedAt, finishedAt)];
  const marks = [
    { name: STARTING, at: input.at },
    ...afterSteps.map((checkpoint) => ({ name: checkpoint.after, at: checkpoint.at })),
    { name: FINISHING, at: finishedAt },
  ];
  let previous = { at: startedAt };
  return marks.map((mark) => {
    const step = timed(mark.name, previous.at, mark.at);
    previous = mark;
    return step;
  });
}

function timed(name: string, startedAt: Date, endedAt: Date): TimedStep {
  return { name, startedAt, endedAt, durationMs: endedAt.getTime() - startedAt.getTime() };
}
