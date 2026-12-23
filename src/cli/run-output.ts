import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import {
  readOpenAiBaseUrl,
  readOpenAiKey,
  readOpenAiPromptCaching,
  readProviderLimits,
} from "../config/config.ts";
import { EventName, type RequestEvent } from "../events/events.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { type CandidateFigures, ModelRequestHandler } from "../model/handler.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../model/providers/openai.ts";
import { ModelCallTally } from "../model/tally.ts";
import { createRequester } from "../requester/requester.ts";
import { type CommandContext, isForThePersonToFix } from "./command.ts";

/**
 * What every command that runs a graph prints round the run, whichever graph it is: the run's
 * key before anything else about the run, then the run's own lines, then the log's path and the
 * tally's figures. A mistake the person can put right, such as a run key no run has, is said
 * alone: no run line, no log path, no tally before it.
 */

/**
 * The logger and the model request handler of one command. Made before anything is asked, so a
 * missing or malformed key is said at once; making it reads the OpenAI key and the provider's
 * limits from the environment.
 */
export class RunOutput {
  readonly logger: Logger;
  readonly handler: ModelRequestHandler;

  constructor(readonly context: CommandContext) {
    this.logger = createLogger(context.settings.log);
    this.handler = handlerFrom(context, this.logger);
  }

  /**
   * Does the work, then prints the log's path and the figures, also when the work failed, unless
   * it failed with a mistake the person can put right.
   */
  async withLogShown(work: () => Promise<number>): Promise<number> {
    try {
      const exitCode = await work();
      this.showLog();
      return exitCode;
    } catch (error) {
      if (!isForThePersonToFix(error)) this.showLog();
      throw error;
    }
  }

  private showLog(): void {
    // The path of the log first: it is what a person needs if anything after it goes wrong.
    console.log(`Log: ${this.logger.filePath}`);
    printFigures(this.handler.figures());
  }
}

/** The line that names the run, printed once, as the first thing said about the run. */
export class RunLine {
  private printed = false;

  constructor(private readonly runKey: string) {}

  printOnce(): void {
    if (this.printed) return;
    this.printed = true;
    console.log(`Run: ${this.runKey}`);
  }
}

/** Shows a request's events as they happen: a line per status, and the model's text as it comes. */
export class RequestStatusPrinter {
  private isMidText = false;
  private textPrinted = false;

  constructor(private readonly runLine: RunLine) {}

  get hasPrintedText(): boolean {
    return this.textPrinted;
  }

  readonly print = (event: RequestEvent): void => {
    this.runLine.printOnce();
    if (event.name === EventName.Token) {
      process.stdout.write(event.text);
      this.isMidText = true;
      this.textPrinted = true;
      return;
    }
    const line = statusLineOf(event);
    if (line !== undefined) this.printLine(line);
  };

  /** A line of the run's own, after any text still on its line. */
  printLine(line: string): void {
    this.runLine.printOnce();
    if (this.isMidText) process.stdout.write("\n");
    this.isMidText = false;
    console.log(line);
  }
}

function statusLineOf(event: Exclude<RequestEvent, { name: EventName.Token }>): string | undefined {
  switch (event.name) {
    case EventName.RequestStarted:
      return `· request ${event.requestId} started`;
    case EventName.AttemptStarted:
      return `· attempt ${event.attempt} started`;
    case EventName.AttemptAnswered:
    case EventName.AttemptFailed:
      return `· attempt ${event.attempt}: ${event.outcome}, ${event.durationMs} ms`;
    case EventName.RetryScheduled:
      return `· retry in ${event.waitMs} ms`;
    case EventName.RequestSucceeded:
    case EventName.RequestFailed:
      return undefined;
  }
}

/** Puts the handler together from its parts: the one provider, its limits, the tally, the alerts. */
function handlerFrom(context: CommandContext, logger: Logger): ModelRequestHandler {
  const { settings, environment } = context;
  const provider = new OpenAiProvider({
    apiKey: readOpenAiKey(environment),
    limits: readProviderLimits(environment, OPENAI_LIMIT_SETTINGS),
    baseUrl: readOpenAiBaseUrl(environment),
    promptCaching: readOpenAiPromptCaching(environment),
  });
  return new ModelRequestHandler({
    providers: [provider],
    chooser: new FirstCandidateChooser(),
    tally: new ModelCallTally({ directory: settings.log.directory }),
    alerter: new Alerter([new TerminalChannel()], logger),
    requester: createRequester({ logger, policy: settings.requestPolicy }),
  });
}

function printFigures(figures: CandidateFigures[]): void {
  for (const each of figures) {
    const speed = `median ${each.medianMs} ms, slowest ${each.slowestMs} ms`;
    console.log(
      `Tally, ${each.provider} ${each.model}: ${each.calls} calls, ${each.failures} failed, ${speed}`,
    );
  }
}
