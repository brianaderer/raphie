import type { BaseCheckpointSaver } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import type { Database } from "../database/database.ts";

/**
 * Saves the graph's state after every step, under the run's key, in the tool's own database
 * (plans/11-checkpointer.md). LangGraph's own Postgres saver, on the same pool as everything
 * else; its package makes and owns its tables (checkpoints, checkpoint_blobs, checkpoint_writes,
 * checkpoint_migrations). Each checkpoint carries `ts`, the UTC time to the millisecond at which
 * LangGraph made it.
 */
export type Checkpointer = BaseCheckpointSaver;

/** The saver, with its tables brought up to date. Safe to call on every start. */
export async function checkpointerFor(database: Database): Promise<Checkpointer> {
  const saver = new PostgresSaver(database.pool);
  await saver.setup();
  return saver;
}

/**
 * The saver, for reading what is already saved. It brings no table up to date, so opening it
 * writes nothing; a run's checkpoints exist only where a saver from checkpointerFor made them.
 */
export function savedCheckpointsIn(database: Database): Checkpointer {
  return new PostgresSaver(database.pool);
}
