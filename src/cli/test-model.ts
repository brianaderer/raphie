import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import { readOpenAiBaseUrl, readOpenAiKey, readProviderLimits } from "../config/config.ts";
import { EventName, type RequestEvent } from "../events/events.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { type CandidateFigures, type ModelAnswer, ModelRequestHandler } from "../model/handler.ts";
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
  usage: "test-model [prompt] [--instructions '<text>']",
  summary:
    "Send a prompt to the model through the request handler and print its answer as it arrives.",
  async run(commandArguments, context) {
    const logger = createLogger(context.settings.log);
    const handler = handlerFrom(context, logger);
    const request = await modelRequestFrom(commandArguments);
    try {
      printAnswer(await handler.complete(request, new StatusPrinter().print));
      return EXIT_OK;
    } catch (error) {
      printFailure(error);
      return EXIT_FAILED;
    } finally {
      // The path of the log first: it is what a person needs if anything after it goes wrong.
      console.log(`Log: ${logger.filePath}`);
      printFigures(handler.figures());
    }
  },
};

/** Puts the handler together from its parts: the one provider, its limits, the tally, the alerts. */
function handlerFrom(context: CommandContext, logger: Logger): ModelRequestHandler {
  const { settings, environment } = context;
  const provider = new OpenAiProvider({
    apiKey: readOpenAiKey(environment),
    limits: readProviderLimits(environment, OPENAI_LIMIT_SETTINGS),
    baseUrl: readOpenAiBaseUrl(environment),
  });
  return new ModelRequestHandler({
    providers: [provider],
    chooser: new FirstCandidateChooser(),
    tally: new ModelCallTally({ directory: settings.log.directory }),
    alerter: new Alerter([new TerminalChannel()], logger),
    requester: createRequester({ logger, policy: settings.requestPolicy }),
  });
}

async function modelRequestFrom(commandArguments: string[]) {
  const { values, positionals } = parsedArguments(commandArguments, {
    instructions: { type: "string" },
  });
  const input = positionals.join(" ") || (await askForPrompt());
  return { instructions: values.instructions ?? DEFAULT_INSTRUCTIONS, input };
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

  readonly print = (event: RequestEvent): void => {
    if (event.name === EventName.Token) {
      process.stdout.write(event.text);
      this.isMidText = true;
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

function printAnswer(answer: ModelAnswer): void {
  console.log(`Provider: ${answer.provider}`);
  console.log(`Model: ${answer.model}`);
  console.log(`Attempts: ${answer.attempts.length}`);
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
