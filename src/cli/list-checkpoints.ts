import type { Checkpointed } from "../agent/checkpointed-run.ts";
import { savedCheckpointsIn } from "../agent/checkpointer.ts";
import { savedRun } from "../agent/saved-runs.ts";
import { RunRecorder } from "../database/recorder.ts";
import { type Command, EXIT_OK, parsedArguments, UsageError } from "./command.ts";

/**
 * A run's checkpoints, by its key, oldest first (plans/11-checkpointer.md): each one's id, the
 * step whose result it holds, and when it was made, in UTC to the millisecond, read with the
 * graph that ran it. A run is resumed from one with `resume`. It only reads.
 */
export const listCheckpoints: Command = {
  name: "list-checkpoints",
  usage: "list-checkpoints <run key>",
  summary: "List a run's checkpoints: each one's id, its step and its time.",
  async run(commandArguments, context) {
    const runKey = runKeyGiven(commandArguments);
    const checkpoints = await context.withDatabase(async (database) => {
      const run = await new RunRecorder(database, context.settings.log.secretValues ?? []).runOf(
        runKey,
      );
      return savedRun(run, savedCheckpointsIn(database)).history();
    });
    console.log(`Run: ${runKey}`);
    for (const checkpoint of checkpoints) console.log(lineOf(checkpoint, widestStep(checkpoints)));
    return EXIT_OK;
  },
};

function runKeyGiven(commandArguments: string[]): string {
  const { positionals } = parsedArguments(commandArguments, {});
  const [runKey, ...more] = positionals;
  if (runKey === undefined || more.length > 0)
    throw new UsageError(`Write one run key: ${listCheckpoints.usage}`);
  return runKey;
}

function lineOf(checkpoint: Checkpointed, stepWidth: number): string {
  const line = `${checkpoint.id}  ${checkpoint.after.padEnd(stepWidth)}  ${checkpoint.at.toISOString()}`;
  return checkpoint.resumedFrom === undefined
    ? line
    : `${line}  resumed from ${checkpoint.resumedFrom}`;
}

function widestStep(checkpoints: Checkpointed[]): number {
  return Math.max(0, ...checkpoints.map((checkpoint) => checkpoint.after.length));
}
