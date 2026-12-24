import { checkpointerFor } from "../agent/checkpointer.ts";
import type { EmailParts, EmailRunEvent, WrittenEmail } from "../agent/email-graph.ts";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import type { Database } from "../database/database.ts";
import { RunRecorder } from "../database/recorder.ts";
import { GoToMarketHelper } from "../helper/helper-client.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import { modelHandlerFor } from "../model/handler-from-settings.ts";
import { createRequester } from "../requester/requester.ts";
import {
  type CommandContext,
  EXIT_FAILED,
  EXIT_OK,
  helperUrlOf,
  isForThePersonToFix,
  standInLine,
} from "./command.ts";
import { showEmail, showFailure } from "./email-outcome.ts";
import { EmailStatusPrinter } from "./email-status.ts";
import { RunLine } from "./run-output.ts";

/**
 * One run of the email graph as the person sees it (plans/02-command-line.md, What the person
 * sees), for the command that starts one (write-email) and the one that resumes one (resume):
 * the email alone on standard output; on standard error the run's key, the helper's and the
 * guards' status, never a draft's text, the alignment score, the key again and the log's path.
 * A mistake the person can put right, such as a checkpoint the run does not have, is said alone.
 */

/** How the run is started or continued, given the parts it needs. */
export type EmailStart = (parts: EmailParts) => Promise<WrittenEmail>;

/** Made before anything is asked, so a missing or malformed key is said at once. */
export class EmailRunPrinter {
  private readonly logger: Logger;
  private readonly alerter: Alerter;
  private readonly handler: ModelRequestHandler;

  constructor(private readonly context: CommandContext) {
    this.logger = createLogger(context.settings.log);
    this.alerter = new Alerter([new TerminalChannel()], this.logger);
    this.handler = modelHandlerFor(context, { logger: this.logger, alerter: this.alerter });
  }

  /** Runs and shows in a database already open, and answers with the exit code. */
  async runIn(database: Database, runKey: string, start: EmailStart): Promise<number> {
    const runLine = new RunLine(runKey, console.error);
    try {
      const written = await start(await this.partsIn(database, runLine));
      runLine.printOnce();
      showEmail(written, this.context.settings.log.secretValues);
      return EXIT_OK;
    } catch (failure) {
      if (isForThePersonToFix(failure)) throw failure;
      runLine.printOnce();
      showFailure(failure, runKey, this.context.settings.log.secretValues);
      return EXIT_FAILED;
    } finally {
      this.showEnd(runLine, runKey);
    }
  }

  private async partsIn(database: Database, runLine: RunLine): Promise<EmailParts> {
    const { settings, helperStubScenario } = this.context;
    const limits = {
      helperPolicy: settings.requestPolicy,
      helperSlowAlertMs: settings.helperSlowAlertMs,
    };
    const shown = { limits, secretValues: settings.log.secretValues };
    const status = new EmailStatusPrinter(
      helperStubScenario === undefined
        ? shown
        : { ...shown, standInLine: standInLine(helperStubScenario) },
    );
    return {
      handler: this.handler,
      embedder: this.handler,
      helper: this.helper(),
      recorder: new RunRecorder(database, settings.log.secretValues),
      checkpointer: await checkpointerFor(database),
      settings: {
        maxDrafts: settings.maxDrafts,
        helperConfidenceLines: settings.helperConfidenceLines,
      },
      onEvent: (event: EmailRunEvent) => {
        runLine.printOnce();
        status.print(event);
      },
    };
  }

  private helper(): GoToMarketHelper {
    const { settings } = this.context;
    return new GoToMarketHelper({
      requester: createRequester({ logger: this.logger, policy: settings.requestPolicy }),
      alerter: this.alerter,
      url: helperUrlOf(this.context),
      slowAlertMs: settings.helperSlowAlertMs,
    });
  }

  /** The key again and the log's path, once the run has been named; nothing after a mistake said alone. */
  private showEnd(runLine: RunLine, runKey: string): void {
    if (!runLine.hasPrinted) return;
    console.error(`Run: ${runKey}`);
    console.error(`Log: ${this.logger.filePath}`);
  }
}
