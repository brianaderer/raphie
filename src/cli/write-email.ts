import { randomUUID } from "node:crypto";
import { checkpointerFor } from "../agent/checkpointer.ts";
import {
  type EmailParts,
  type EmailRun,
  inputsSavedUnder,
  writeEmail,
} from "../agent/email-graph.ts";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import type { Database } from "../database/database.ts";
import { RunRecorder } from "../database/recorder.ts";
import { GoToMarketHelper } from "../helper/helper-client.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import { modelHandlerFor } from "../model/handler-from-settings.ts";
import { createRequester } from "../requester/requester.ts";
import { type Command, type CommandContext, EXIT_FAILED, EXIT_OK, helperUrlOf } from "./command.ts";
import { type EmailRequest, emailRequestFrom } from "./email-inputs.ts";
import { showEmail, showFailure } from "./email-outcome.ts";
import { askForWhatIsMissing } from "./email-questions.ts";
import { EmailStatusPrinter } from "./email-status.ts";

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
    "write-email [--recipient '<name>'] [--company '<name>'] [--description '<text>'] [--tone direct|warm] | --resume <run key>",
  summary:
    "Ask the four questions the options leave out and write the email; the email alone goes to standard output.",
  async run(commandArguments, context) {
    const request = emailRequestFrom(commandArguments);
    const logger = createLogger(context.settings.log);
    const alerter = new Alerter([new TerminalChannel()], logger);
    const handler = modelHandlerFor(context, { logger, alerter });
    return context.withDatabase(async (database) => {
      const parts = await emailPartsFor(context, { database, handler, logger, alerter });
      const run = await runAskedFor(request, parts);
      return writeAndShow(run, parts, logger);
    });
  },
};

interface Made {
  database: Database;
  handler: ModelRequestHandler;
  logger: Logger;
  alerter: Alerter;
}

async function emailPartsFor(context: CommandContext, made: Made): Promise<EmailParts> {
  const { settings } = context;
  const { database, handler, logger, alerter } = made;
  return {
    handler,
    embedder: handler,
    helper: new GoToMarketHelper({
      requester: createRequester({ logger, policy: settings.requestPolicy }),
      alerter,
      url: helperUrlOf(context),
      slowAlertMs: settings.helperSlowAlertMs,
    }),
    recorder: new RunRecorder(database, settings.log.secretValues ?? []),
    checkpointer: await checkpointerFor(database),
    settings: {
      maxDrafts: settings.maxDrafts,
      helperConfidenceLines: settings.helperConfidenceLines,
    },
    onEvent: new EmailStatusPrinter({
      helperPolicy: settings.requestPolicy,
      helperSlowAlertMs: settings.helperSlowAlertMs,
    }).print,
  };
}

/** A run resumed with the inputs saved under its key; otherwise the questions, and a key. */
async function runAskedFor(request: EmailRequest, parts: EmailParts): Promise<EmailRun> {
  const { resumeKey, given } = request;
  const saved = resumeKey === undefined ? undefined : await inputsSavedUnder(resumeKey, parts);
  if (resumeKey !== undefined && saved !== undefined) return { runKey: resumeKey, inputs: saved };
  const inputs = await askForWhatIsMissing(given);
  return { runKey: resumeKey ?? randomUUID(), inputs };
}

async function writeAndShow(run: EmailRun, parts: EmailParts, logger: Logger): Promise<number> {
  console.error(`Run: ${run.runKey}`);
  try {
    showEmail(await writeEmail(run, parts));
    return EXIT_OK;
  } catch (failure) {
    showFailure(failure, run.runKey);
    return EXIT_FAILED;
  } finally {
    console.error(`Run: ${run.runKey}`);
    console.error(`Log: ${logger.filePath}`);
  }
}
