import type { RunnableConfig } from "@langchain/core/runnables";
import type { BaseCheckpointSaver } from "@langchain/langgraph";
import type { RunRecorder } from "../database/recorder.ts";

/**
 * Runs a compiled graph under a run's key, with the checkpointer it was compiled with, and keeps
 * the run's row in step (plans/11-checkpointer.md). The key is the checkpointer's thread.
 */

/** What this module needs of a LangGraph graph compiled with a checkpointer. */
export interface CheckpointedGraph<State> {
  invoke(input: unknown, config: RunnableConfig & { durability: "sync" }): Promise<State>;
  getState(config: RunnableConfig): Promise<Snapshot>;
  getStateHistory(config: RunnableConfig): AsyncIterable<Snapshot>;
}

interface Snapshot {
  values: unknown;
  next: readonly string[];
  createdAt?: string;
  metadata?: { source?: string };
  config: RunnableConfig;
  parentConfig?: RunnableConfig;
}

/** One checkpoint of one run, by the run's key and the checkpoint's id. */
export interface RunCheckpoint {
  runKey: string;
  checkpointId: string;
}

/** One saved checkpoint: its id, the step whose result it holds, when it was saved, the state then. */
export interface Checkpointed {
  id: string;
  after: string;
  /** Set on the copy a resumed run begins with: the id of the checkpoint it was resumed from. */
  resumedFrom?: string;
  /** UTC, to the millisecond, as LangGraph stamped the checkpoint when it made it. */
  at: Date;
  values: Record<string, unknown>;
}

/**
 * LangGraph saves a step's checkpoint while the next step runs, unless told to wait for it. A step
 * that ran before its predecessor's checkpoint was saved could be repeated on a resume, and a
 * checkpoint that cannot be saved would go unnoticed, so every step waits (plans/11-checkpointer.md).
 */
const SAVED_BEFORE_THE_NEXT_STEP = "sync";

/** The name given to the checkpoint that holds only the run's input. */
export const THE_INPUT = "input";

export interface CheckpointedRun {
  runKey: string;
  /** What the run was asked, as the run's record keeps it. */
  request: unknown;
  /** The state a new run starts from. */
  firstState: Record<string, unknown>;
}

export async function runCheckpointed<State>(
  graph: CheckpointedGraph<State>,
  run: CheckpointedRun,
  recorder: RunRecorder,
): Promise<State> {
  const config = threadOf(run.runKey);
  const saved = await graph.getState(config);
  if (hasFinished(saved)) return saved.values as State;
  await recorder.startRun(run.runKey, run.request);
  try {
    const input = hasStarted(saved) ? null : run.firstState;
    const state = await graph.invoke(input, { ...config, durability: SAVED_BEFORE_THE_NEXT_STEP });
    await recorder.finishRun(run.runKey);
    return state;
  } catch (error) {
    await recorder.failRun(run.runKey, String(error));
    throw error;
  }
}

/**
 * Runs the graph again from one of the run's checkpoints, under the run's key, asking for
 * nothing: the checkpoint holds the state the steps after it need. The steps after it run again
 * and their checkpoints are added beside the ones already there, which are kept. A checkpoint
 * with nothing left to run answers with the state it holds and runs nothing.
 */
export async function resumeCheckpointed<State>(
  graph: CheckpointedGraph<State>,
  from: RunCheckpoint,
  recorder: RunRecorder,
): Promise<State> {
  const run = await recorder.runOf(from.runKey);
  const saved = await savedSnapshotAt(graph, from);
  if (hasFinished(saved)) return saved.values as State;
  await recorder.startRun(from.runKey, run.input);
  try {
    const state = await graph.invoke(null, {
      ...checkpointOf(from),
      durability: SAVED_BEFORE_THE_NEXT_STEP,
    });
    await recorder.finishRun(from.runKey);
    return state;
  } catch (error) {
    await recorder.failRun(from.runKey, String(error));
    throw error;
  }
}

/**
 * Everything the checkpoint saved, as LangGraph keeps it: the state's fields, and, in the first
 * checkpoint, the input as given, under LangGraph's first step (START).
 */
export async function savedChannelsAt(
  checkpointer: BaseCheckpointSaver,
  from: RunCheckpoint,
): Promise<Record<string, unknown>> {
  const saved = await checkpointer.getTuple(checkpointOf(from));
  if (saved === undefined) throw new CheckpointNotFoundError(from);
  return saved.checkpoint.channel_values;
}

/** The run has no checkpoint with that id. */
export class CheckpointNotFoundError extends Error {
  constructor(from: RunCheckpoint) {
    super(`The run ${from.runKey} has no checkpoint ${from.checkpointId}.`);
    this.name = "CheckpointNotFoundError";
  }
}

/**
 * The run's checkpoints, oldest first. The first holds the input as given, before anything ran;
 * the next, the input as LangGraph's own first step (START) wrote it into the state; then one
 * after each step. A run resumed from an earlier checkpoint adds its own after the ones there
 * were, so the step a checkpoint holds is read from the checkpoint it was made from.
 */
export async function historyOf<State>(
  graph: CheckpointedGraph<State>,
  runKey: string,
): Promise<Checkpointed[]> {
  const newestFirst: Snapshot[] = [];
  for await (const snapshot of graph.getStateHistory(threadOf(runKey))) newestFirst.push(snapshot);
  const byId = new Map(newestFirst.map((snapshot) => [idOf(snapshot.config), snapshot]));
  const stepHeldBy = (snapshot: Snapshot): string => {
    const parent = byId.get(idOf(snapshot.parentConfig));
    if (parent === undefined) return THE_INPUT;
    return isResumedCopy(snapshot) ? stepHeldBy(parent) : (parent.next[0] ?? THE_INPUT);
  };
  return newestFirst.reverse().map((snapshot) => ({
    id: idOf(snapshot.config),
    after: stepHeldBy(snapshot),
    ...(isResumedCopy(snapshot) ? { resumedFrom: idOf(snapshot.parentConfig) } : {}),
    at: new Date(snapshot.createdAt ?? Number.NaN),
    values: snapshot.values as Record<string, unknown>,
  }));
}

// LangGraph's mark on the copy of a checkpoint that a run resumed from it begins with.
const RESUMED_COPY = "fork";

function isResumedCopy(snapshot: Snapshot): boolean {
  return snapshot.metadata?.source === RESUMED_COPY;
}

/** The state the run's last checkpoint holds. */
export async function lastStateOf<State>(
  graph: CheckpointedGraph<State>,
  runKey: string,
): Promise<unknown> {
  return (await graph.getState(threadOf(runKey))).values;
}

/** The step the run's last checkpoint had still to run; the run stopped there, or was stopped. */
export async function stepAheadOf<State>(
  graph: CheckpointedGraph<State>,
  runKey: string,
): Promise<string> {
  const [ahead] = (await graph.getState(threadOf(runKey))).next;
  if (ahead === undefined) throw new NothingLeftToRunError(runKey);
  return ahead;
}

/** The run's last checkpoint has nothing left to run: it finished, or no run has its key. */
export class NothingLeftToRunError extends Error {
  constructor(runKey: string) {
    super(`The run ${runKey} has no step left to run.`);
    this.name = "NothingLeftToRunError";
  }
}

function threadOf(runKey: string): RunnableConfig {
  return { configurable: { thread_id: runKey } };
}

function checkpointOf(from: RunCheckpoint): RunnableConfig {
  return { configurable: { thread_id: from.runKey, checkpoint_id: from.checkpointId } };
}

function idOf(config: RunnableConfig | undefined): string {
  return String(config?.configurable?.checkpoint_id ?? "");
}

async function savedSnapshotAt<State>(
  graph: CheckpointedGraph<State>,
  from: RunCheckpoint,
): Promise<Snapshot> {
  const saved = await graph.getState(checkpointOf(from));
  if (!hasStarted(saved)) throw new CheckpointNotFoundError(from);
  return saved;
}

function hasStarted(snapshot: Snapshot): boolean {
  return snapshot.createdAt !== undefined;
}

function hasFinished(snapshot: Snapshot): boolean {
  return hasStarted(snapshot) && snapshot.next.length === 0;
}
