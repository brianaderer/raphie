import { EMAIL_GRAPH, resumeEmail } from "../agent/email-graph.ts";
import { HELLO_GRAPH, resumeHello } from "../agent/hello.ts";
import type { RunToResume } from "../agent/resume.ts";
import { UnknownGraphError } from "../agent/saved-runs.ts";
import type { Database } from "../database/database.ts";
import { RunRecorder } from "../database/recorder.ts";
import { type Command, type CommandContext, parsedArguments, UsageError } from "./command.ts";
import { EmailRunPrinter } from "./email-run.ts";
import { HelloRunPrinter } from "./hello-run.ts";

/**
 * The one command that resumes a run (plans/11-checkpointer.md), whichever graph ran it: from
 * the checkpoint named, or from the run's last. It asks the person for nothing: the checkpoint
 * holds the prompt, the model the run first used and everything the steps after it need, so the
 * call that followed it is sent again exactly as it was first sent. Every resume goes through
 * `resumeRun` (src/agent/resume.ts); no other command resumes.
 */
export const resume: Command = {
  name: "resume",
  // An email run resumed before its hints were saved asks the helper again, so the stand-in is
  // started for it as for write-email (plans/06-helper-stub.md); a run that does not ask leaves it idle.
  asksTheHelper: true,
  usage: "resume <run key> [--from <checkpoint id>]",
  summary:
    "Continue a recorded run from its last checkpoint, or from the one named (see list-checkpoints).",
  async run(commandArguments, context) {
    const from = runToResumeGiven(commandArguments);
    return context.withDatabase(async (database) => {
      const { graph } = await new RunRecorder(
        database,
        context.settings.log.secretValues ?? [],
      ).runOf(from.runKey);
      const resumeWithItsGraph = RESUME_OF_EACH_GRAPH[graph];
      if (resumeWithItsGraph === undefined) throw new UnknownGraphError({ ...from, graph });
      return resumeWithItsGraph(context, database, from);
    });
  },
};

type GraphResume = (
  context: CommandContext,
  database: Database,
  from: RunToResume,
) => Promise<number>;

const RESUME_OF_EACH_GRAPH: Record<string, GraphResume> = {
  [HELLO_GRAPH]: (context, database, from) =>
    new HelloRunPrinter(context).runIn(database, from.runKey, (parts) => resumeHello(from, parts)),
  [EMAIL_GRAPH]: (context, database, from) =>
    new EmailRunPrinter(context).runIn(database, from.runKey, (parts) => resumeEmail(from, parts)),
};

function runToResumeGiven(commandArguments: string[]): RunToResume {
  const { values, positionals } = parsedArguments(commandArguments, {
    from: { type: "string" },
  });
  const [runKey, ...more] = positionals;
  if (runKey === undefined || more.length > 0)
    throw new UsageError(`Write one run key: ${resume.usage}`);
  return values.from === undefined ? { runKey } : { runKey, checkpointId: values.from };
}
