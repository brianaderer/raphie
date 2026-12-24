import type { RunnableConfig } from "@langchain/core/runnables";
import type { RunRecorder } from "../database/recorder.ts";
import { keepingTheFirstFailure } from "../failures/first-failure.ts";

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
}

/** One saved checkpoint: the step whose result it holds, when it was saved, and the state then. */
export interface Checkpointed {
  after: string;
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
    await keepingTheFirstFailure(error, () => recorder.failRun(run.runKey, String(error)));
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

function threadOf(runKey: string): RunnableConfig {
  return { configurable: { thread_id: runKey } };
}

function hasStarted(snapshot: Snapshot): boolean {
  return snapshot.createdAt !== undefined;
}

function hasFinished(snapshot: Snapshot): boolean {
  return hasStarted(snapshot) && snapshot.next.length === 0;
}
