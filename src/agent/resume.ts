import type { RunnableConfig } from "@langchain/core/runnables";
import type { RunRecorder } from "../database/recorder.ts";
import {
  type CheckpointedGraph,
  CheckpointNotFoundError,
  checkpointOf,
  hasFinished,
  invokedAndRecorded,
  isSaved,
  threadOf,
} from "./checkpointed-run.ts";

/**
 * The one resume (plans/11-checkpointer.md): every run, whichever graph ran it, is continued
 * through `resumeRun` and nothing else. It is a thin layer over LangGraph's checkpointer, which
 * keeps doing the storing and the restarting; this adds only what LangGraph does not know: the
 * run's key as our record keeps it, our errors for a run or a checkpoint that does not exist, and
 * the run's row, marked as the resume starts and ends. Every call a step makes is stored by the
 * step, as on a new run. A resume asks the person for nothing: the checkpoint holds the state the
 * steps after it need, the model the run first used included.
 */

export interface RunToResume {
  runKey: string;
  /** The checkpoint to continue from; the run's last when none is named. */
  checkpointId?: string;
}

/**
 * Continues the run from the checkpoint named, or from its last. The steps after it run again,
 * and their checkpoints are added beside the ones already there, which are kept. A checkpoint
 * with nothing left to run answers with the state it holds and runs nothing. Raises
 * RunNotFoundError for a key no run has and CheckpointNotFoundError for a checkpoint the run
 * does not have, before anything runs or is recorded.
 */
export async function resumeRun<State>(
  graph: CheckpointedGraph<State>,
  from: RunToResume,
  recorder: RunRecorder,
): Promise<State> {
  await recorder.runOf(from.runKey);
  const at = resumedAt(from);
  const saved = await graph.getState(at);
  if (!isSaved(saved)) throw nothingSavedAt(from);
  if (hasFinished(saved)) return saved.values as State;
  await recorder.restartRun(from.runKey);
  return invokedAndRecorded(graph, { input: null, at }, recorder);
}

function resumedAt({ runKey, checkpointId }: RunToResume): RunnableConfig {
  return checkpointId === undefined ? threadOf(runKey) : checkpointOf({ runKey, checkpointId });
}

function nothingSavedAt({ runKey, checkpointId }: RunToResume): Error {
  return checkpointId === undefined
    ? new RunWithoutCheckpointsError(runKey)
    : new CheckpointNotFoundError({ runKey, checkpointId });
}

/** The run is recorded, and stopped before LangGraph saved its first checkpoint. */
export class RunWithoutCheckpointsError extends Error {
  constructor(runKey: string) {
    super(`The run ${runKey} has no checkpoint to resume from.`);
    this.name = "RunWithoutCheckpointsError";
  }
}
