import { randomUUID } from "node:crypto";
import { checkpointerFor } from "../agent/checkpointer.ts";
import { inputsSavedUnder, writeEmail } from "../agent/email-graph.ts";
import type { EmailInputs } from "../agent/email-state.ts";
import type { Database } from "../database/database.ts";
import type { Command } from "./command.ts";
import { type EmailRequest, emailRequestFrom } from "./email-inputs.ts";
import { askForWhatIsMissing } from "./email-questions.ts";
import { EmailRunPrinter } from "./email-run.ts";

/**
 * The command the brief asks for (plans/02-command-line.md, write-email): the four inputs, from
 * options or the brief's questions, then the email graph (plans/10-agent.md), and the email alone
 * on standard output. It decides nothing about drafts, hints or retries.
 *
 * Order of work: the options, the OpenAI key, the database, and only then the questions, so a
 * person never types four answers into a run that cannot be saved.
 */
export const writeEmailCommand: Command = {
  name: "write-email",
  usage:
    "write-email [--recipient '<name>'] [--company '<name>'] [--description '<text>'] [--tone direct|warm] | --resume <run key>",
  summary:
    "Ask the four questions the options leave out and write the email; the email alone goes to standard output.",
  async run(commandArguments, context) {
    const request = emailRequestFrom(commandArguments);
    const printer = new EmailRunPrinter(context);
    return context.withDatabase(async (database) => {
      const { runKey, inputs } = await runAskedFor(request, database);
      return printer.runIn(database, runKey, (parts) => writeEmail({ runKey, inputs }, parts));
    });
  },
};

/** A run resumed with the inputs saved under its key; otherwise the questions, and a key. */
async function runAskedFor(
  request: EmailRequest,
  database: Database,
): Promise<{ runKey: string; inputs: EmailInputs }> {
  const { resumeKey, given } = request;
  const reading = { checkpointer: await checkpointerFor(database) };
  const saved = resumeKey === undefined ? undefined : await inputsSavedUnder(resumeKey, reading);
  if (resumeKey !== undefined && saved !== undefined) return { runKey: resumeKey, inputs: saved };
  const inputs = await askForWhatIsMissing(given);
  return { runKey: resumeKey ?? randomUUID(), inputs };
}
