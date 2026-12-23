import type { RunnableConfig } from "@langchain/core/runnables";
import type { RunRecorder } from "../database/recorder.ts";

/**
 * Runs a compiled graph under a run's key, with the checkpointer it was compiled with, and keeps
 * the run's row in step (plans/11-checkpointer.md). The key is the checkpointer's thread.
 */

/** What this module needs of a LangGraph graph compiled with a checkpointer. */
export interface CheckpointedGraph<State> {
  invoke(input: unknown, config: RunnableConfig): Promise<State>;
  getState(config: RunnableConfig): Promise<Snapshot>;
  getStateHistory(config: RunnableConfig): AsyncIterable<Snapshot>;
}

interface Snapshot {
  values: unknown;
  next: readonly string[];
  createdAt?: string;
}

/** One saved checkpoint: the step whose result it holds, when it was saved, and the state then. */
export interface Checkpointed {
  after: string;
  /** UTC, to the millisecond, as LangGraph stamped the checkpoint when it made it. */
  at: Date;
  values: Record<string, unknown>;
}

/** The name given to the checkpoint that holds only the run's input. */
export const THE_INPUT = "input";

export async function runCheckpointed<State>(
  graph: CheckpointedGraph<State>,
  run: { runKey: string; request: unknown },
  recorder: RunRecorder,
): Promise<State> {
  const config = threadOf(run.runKey);
  const saved = await graph.getState(config);
  if (hasFinished(saved)) return saved.values as State;
  await recorder.startRun(run.runKey, run.request);
  try {
    const input = hasStarted(saved) ? null : { request: run.request };
    const state = await graph.invoke(input, config);
    await recorder.finishRun(run.runKey);
    return state;
  } catch (error) {
    await recorder.failRun(run.runKey, String(error));
    throw error;
  }
}

/**
 * The run's checkpoints, oldest first. The first holds the input as given, before anything ran;
 * the next, the input as LangGraph's own first step (START) wrote it into the state; then one
 * after each step.
 */
export async function historyOf<State>(
  graph: CheckpointedGraph<State>,
  runKey: string,
): Promise<Checkpointed[]> {
  const newestFirst: Snapshot[] = [];
  for await (const snapshot of graph.getStateHistory(threadOf(runKey))) newestFirst.push(snapshot);
  const oldestFirst = newestFirst.reverse();
  return oldestFirst.map((snapshot, index) => ({
    after: oldestFirst[index - 1]?.next[0] ?? THE_INPUT,
    at: new Date(snapshot.createdAt ?? Number.NaN),
    values: snapshot.values as Record<string, unknown>,
  }));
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

function hasStarted(snapshot: Snapshot): boolean {
  return snapshot.createdAt !== undefined;
}

function hasFinished(snapshot: Snapshot): boolean {
  return hasStarted(snapshot) && snapshot.next.length === 0;
}
