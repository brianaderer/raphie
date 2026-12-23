import { checkpointerFor } from "../agent/checkpointer.ts";
import type { EmailParts, EmailRunEvent, WrittenEmail } from "../agent/email-graph.ts";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import type { Database } from "../database/database.ts";
import { RunRecorder } from "../database/recorder.ts";
import { EventName, type GuardsEvent, type HintsEvent } from "../events/events.ts";
import { GoToMarketHelper } from "../helper/helper-client.ts";
import type { Logger } from "../logger/logger.ts";
import { createRequester } from "../requester/requester.ts";
import { printRequestFailure } from "./attempts.ts";
import { type CommandContext, EXIT_FAILED, EXIT_OK, isForThePersonToFix } from "./command.ts";
import { RequestStatusPrinter, RunLine, RunOutput } from "./run-output.ts";

/**
 * One run of the email graph, printed as it goes, for the command that resumes one (resume):
 * the run's key first, the helper's and the guards' status and each request's events, never a
 * draft's text (plans/02-command-line.md); then the email, the drafts it took, the provider and
 * the model, the log's path and the tally's figures.
 */

/** How the run is continued, given the parts it needs. */
export type EmailStart = (parts: EmailParts) => Promise<WrittenEmail>;

/** Made before anything is asked, so a missing or malformed key is said at once. */
export class EmailRunPrinter {
  private readonly output: RunOutput;
  private readonly helper: GoToMarketHelper;

  constructor(private readonly context: CommandContext) {
    this.output = new RunOutput(context);
    this.helper = helperFrom(context, this.output.logger);
  }

  /** Runs and prints in a database already open, and answers with the exit code. */
  async runIn(database: Database, runKey: string, start: EmailStart): Promise<number> {
    return this.output.withLogShown(() => this.printedRun(database, runKey, start));
  }

  private async printedRun(database: Database, runKey: string, start: EmailStart) {
    const runLine = new RunLine(runKey);
    const status = new EmailStatusPrinter(new RequestStatusPrinter(runLine));
    try {
      const written = await start(await this.partsIn(database, status.print));
      runLine.printOnce();
      printEmail(written);
      return EXIT_OK;
    } catch (error) {
      if (isForThePersonToFix(error)) throw error;
      runLine.printOnce();
      printFailure(error);
      return EXIT_FAILED;
    }
  }

  private async partsIn(database: Database, onEvent: (event: EmailRunEvent) => void) {
    const { settings } = this.context;
    return {
      handler: this.output.handler,
      helper: this.helper,
      recorder: new RunRecorder(database, settings.log.secretValues ?? []),
      checkpointer: await checkpointerFor(database),
      settings: {
        maxDrafts: settings.maxDrafts,
        helperConfidenceLines: settings.helperConfidenceLines,
      },
      onEvent,
    };
  }
}

/** The helper, at the address the settings give, under the requester's policy and the alerts. */
function helperFrom({ settings }: CommandContext, logger: Logger): GoToMarketHelper {
  return new GoToMarketHelper({
    requester: createRequester({ logger, policy: settings.requestPolicy }),
    alerter: new Alerter([new TerminalChannel()], logger),
    url: settings.helperUrl,
    slowAlertMs: settings.helperSlowAlertMs,
  });
}

/** A line per status of the helper, the guards and each request; a draft's tokens are not shown. */
class EmailStatusPrinter {
  constructor(private readonly requests: RequestStatusPrinter) {}

  readonly print = (event: EmailRunEvent): void => {
    if (event.name === EventName.Token) return;
    if (isHintsEvent(event)) this.printLines([hintsLineOf(event)]);
    else if (isGuardsEvent(event)) this.printLines(guardsLinesOf(event));
    else this.requests.print(event);
  };

  private printLines(lines: string[]): void {
    for (const line of lines) this.requests.printLine(line);
  }
}

const HINTS_EVENTS: readonly string[] = [
  EventName.HintsRequested,
  EventName.HintsReceived,
  EventName.HintsUnavailable,
];
const GUARDS_EVENTS: readonly string[] = [
  EventName.GuardsStreaming,
  EventName.GuardsChecking,
  EventName.GuardsReject,
  EventName.GuardsPass,
];

function isHintsEvent(event: EmailRunEvent): event is HintsEvent {
  return HINTS_EVENTS.includes(event.name);
}

function isGuardsEvent(event: EmailRunEvent): event is GuardsEvent {
  return GUARDS_EVENTS.includes(event.name);
}

function hintsLineOf(event: HintsEvent): string {
  switch (event.name) {
    case EventName.HintsRequested:
      return `· asking the helper about ${event.companyName}`;
    case EventName.HintsReceived:
      return `· hints: ${event.treatment}, confidence ${event.confidence ?? "not given"}`;
    case EventName.HintsUnavailable:
      return `· no hints: ${event.reason}`;
  }
}

function guardsLinesOf(event: GuardsEvent): string[] {
  const draft = `· draft ${event.draftNumber}`;
  switch (event.name) {
    case EventName.GuardsStreaming:
      return [`${draft}: writing`];
    case EventName.GuardsChecking:
      return [`${draft}: checking`];
    case EventName.GuardsPass:
      return [`${draft}: passed`];
    case EventName.GuardsReject:
      return [
        `${draft}: rejected`,
        ...event.issues.map(
          (issue) => `    ${issue.rule}: "${issue.excerpt}" ${issue.explanation}`,
        ),
      ];
  }
}

/** The email, exactly as the program assembled it, then what it took. */
function printEmail(written: WrittenEmail): void {
  console.log(`\n${written.email}\n`);
  console.log(`Drafts: ${written.drafts}`);
  console.log(`Provider: ${written.provider}`);
  console.log(`Model: ${written.model}`);
}

function printFailure(error: unknown): void {
  if (!(error instanceof Error)) throw error;
  printRequestFailure(error);
}
