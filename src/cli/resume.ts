import { resumeHello } from "../agent/hello.ts";
import { type Command, parsedArguments, UsageError } from "./command.ts";
import { HelloRunPrinter } from "./hello-run.ts";

/**
 * Resumes a run from one of its checkpoints (plans/11-checkpointer.md). It asks the person for
 * nothing: the checkpoint holds the prompt and everything the steps after it need, so the call
 * that followed it is sent again exactly as it was first sent.
 */
export const resume: Command = {
  name: "resume",
  usage: "resume <run key> --from <checkpoint id>",
  summary: "Run a recorded run again from one of its checkpoints (see list-checkpoints).",
  async run(commandArguments, context) {
    const from = checkpointGiven(commandArguments);
    return new HelloRunPrinter(context).run(from.runKey, (parts) => resumeHello(from, parts));
  },
};

function checkpointGiven(commandArguments: string[]) {
  const { values, positionals } = parsedArguments(commandArguments, {
    from: { type: "string" },
  });
  const [runKey, ...more] = positionals;
  if (runKey === undefined || more.length > 0)
    throw new UsageError(`Write one run key: ${resume.usage}`);
  if (values.from === undefined) throw new UsageError(`Say which checkpoint: ${resume.usage}`);
  return { runKey, checkpointId: values.from };
}
