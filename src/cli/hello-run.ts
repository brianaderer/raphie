import { checkpointerFor } from "../agent/checkpointer.ts";
import type { HelloAnswer, HelloParts } from "../agent/hello.ts";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import {
  readOpenAiBaseUrl,
  readOpenAiKey,
  readOpenAiPromptCaching,
  readProviderLimits,
} from "../config/config.ts";
import { RunRecorder } from "../database/recorder.ts";
import { EventName, type RequestEvent } from "../events/events.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { type CandidateFigures, ModelRequestHandler } from "../model/handler.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../model/providers/openai.ts";
import { ModelCallTally } from "../model/tally.ts";
import { createRequester } from "../requester/requester.ts";
import { printRequestFailure } from "./attempts.ts";
import { type CommandContext, EXIT_FAILED, EXIT_OK, isForThePersonToFix } from "./command.ts";

/**
 * One run of the agent's hello graph, printed as it goes, for the commands that start one
 * (test-model) or resume one (resume): the run's key first, the request's events and the text as
 * it arrives, then the provider, model and attempts, the log's path and the tally's figures.
 */

/** How the run is started, given the parts it needs: a new run, or a resume from a checkpoint. */
export type HelloStart = (parts: HelloParts) => Promise<HelloAnswer>;

/**
 * Made before anything is asked, so a missing or malformed key is said at once. Making it reads
 * the OpenAI key and the provider's limits from the environment.
 */
export class HelloRunPrinter {
  private readonly logger: Logger;
  private readonly handler: ModelRequestHandler;

  constructor(private readonly context: CommandContext) {
    this.logger = createLogger(context.settings.log);
    this.handler = handlerFrom(context, this.logger);
  }

  /** Runs and prints, and answers with the exit code. */
  async run(runKey: string, start: HelloStart): Promise<number> {
    try {
      return await this.context.withDatabase(async (database) =>
        printedRun(runKey, start, {
          handler: this.handler,
          recorder: new RunRecorder(database, this.context.settings.log.secretValues ?? []),
          checkpointer: await checkpointerFor(database),
        }),
      );
    } finally {
      // The path of the log first: it is what a person needs if anything after it goes wrong.
      console.log(`Log: ${this.logger.filePath}`);
      printFigures(this.handler.figures());
    }
  }
}

/**
 * The run under its key, which is printed first. A run with nothing left to do is not run
 * again: its saved answer is printed, since no text arrives as it is written.
 */
async function printedRun(runKey: string, start: HelloStart, parts: HelloParts): Promise<number> {
  console.log(`Run: ${runKey}`);
  const printer = new StatusPrinter();
  try {
    const answer = await start({ ...parts, onEvent: printer.print });
    if (!printer.hasPrintedText) console.log(answer.text);
    printAnswer(answer);
    return EXIT_OK;
  } catch (error) {
    if (isForThePersonToFix(error)) throw error;
    printFailure(error);
    return EXIT_FAILED;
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

/** Shows a request's events as they happen: a line per status, and the model's text as it comes. */
class StatusPrinter {
  private isMidText = false;
  private textPrinted = false;

  get hasPrintedText(): boolean {
    return this.textPrinted;
  }

  readonly print = (event: RequestEvent): void => {
    if (event.name === EventName.Token) {
      process.stdout.write(event.text);
      this.isMidText = true;
      this.textPrinted = true;
      return;
    }
    const line = statusLineOf(event);
    if (line === undefined) return;
    if (this.isMidText) process.stdout.write("\n");
    this.isMidText = false;
    console.log(line);
  };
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

function printAnswer(answer: HelloAnswer): void {
  console.log(`Provider: ${answer.provider}`);
  console.log(`Model: ${answer.model}`);
  console.log(`Attempts: ${answer.attempts}`);
}

function printFailure(error: unknown): void {
  if (!(error instanceof Error)) throw error;
  printRequestFailure(error);
}

function printFigures(figures: CandidateFigures[]): void {
  for (const each of figures) {
    const speed = `median ${each.medianMs} ms, slowest ${each.slowestMs} ms`;
    console.log(
      `Tally, ${each.provider} ${each.model}: ${each.calls} calls, ${each.failures} failed, ${speed}`,
    );
  }
}
