import { randomUUID } from "node:crypto";
import { checkpointerFor } from "../agent/checkpointer.ts";
import { type HelloAnswer, type HelloParts, type HelloRun, runHello } from "../agent/hello.ts";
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
import { Terminal } from "./ask.ts";
import { printRequestFailure } from "./attempts.ts";
import {
  type Command,
  type CommandContext,
  EXIT_FAILED,
  EXIT_OK,
  parsedArguments,
} from "./command.ts";

const DEFAULT_PROMPT = "Say hello in one sentence.";
const DEFAULT_INSTRUCTIONS = "Answer plainly and briefly.";

export const testModel: Command = {
  name: "test-model",
  usage: "test-model [prompt] [--instructions '<text>'] [--resume <run key>]",
  summary:
    "Send a prompt to the model through the request handler and print its answer as it arrives.",
  async run(commandArguments, context) {
    const logger = createLogger(context.settings.log);
    const handler = handlerFrom(context, logger);
    const run = await runFrom(commandArguments);
    try {
      return await context.withDatabase(async (database) =>
        runAndPrint(run, {
          handler,
          recorder: new RunRecorder(database, context.settings.log.secretValues ?? []),
          checkpointer: await checkpointerFor(database),
        }),
      );
    } finally {
      // The path of the log first: it is what a person needs if anything after it goes wrong.
      console.log(`Log: ${logger.filePath}`);
      printFigures(handler.figures());
    }
  },
};

/**
 * One run of the hello graph under its key, which is printed first. A finished run is not run
 * again: its saved answer is printed, since no text arrives as it is written.
 */
async function runAndPrint(run: HelloRun, parts: HelloParts): Promise<number> {
  console.log(`Run: ${run.runKey}`);
  const printer = new StatusPrinter();
  try {
    const answer = await runHello(run, { ...parts, onEvent: printer.print });
    if (!printer.hasPrintedText) console.log(answer.text);
    printAnswer(answer);
    return EXIT_OK;
  } catch (error) {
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

/** The run asked for: a new key, or the one given to resume; and the request. */
async function runFrom(commandArguments: string[]): Promise<HelloRun> {
  const { values, positionals } = parsedArguments(commandArguments, {
    instructions: { type: "string" },
    resume: { type: "string" },
  });
  const input = positionals.join(" ") || (await askForPrompt());
  const request = { instructions: values.instructions ?? DEFAULT_INSTRUCTIONS, input };
  return { runKey: values.resume ?? randomUUID(), request };
}

async function askForPrompt(): Promise<string> {
  const terminal = new Terminal();
  try {
    return await terminal.ask("Prompt", DEFAULT_PROMPT);
  } finally {
    terminal.close();
  }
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
