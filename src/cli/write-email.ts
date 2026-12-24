import { randomUUID } from "node:crypto";
import { writeEmail } from "../agent/email-graph.ts";
import type { Command } from "./command.ts";
import { inputsGivenIn } from "./email-inputs.ts";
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
  asksTheHelper: true,
  usage:
    "write-email [--recipient '<name>'] [--company '<name>'] [--description '<text>'] [--tone direct|warm]",
  summary:
    "Ask the four questions the options leave out and write the email; the email alone goes to standard output.",
  async run(commandArguments, context) {
    const given = inputsGivenIn(commandArguments);
    const printer = new EmailRunPrinter(context);
    return context.withDatabase(async (database) => {
      const inputs = await askForWhatIsMissing(given);
      const runKey = randomUUID();
      return printer.runIn(database, runKey, (parts) => writeEmail({ runKey, inputs }, parts));
    });
  },
};
