import { randomUUID } from "node:crypto";
import { type HelloAnswer, runHello } from "../agent/hello.ts";
import { RunRecorder } from "../database/recorder.ts";
import { EventName, type RequestEvent } from "../events/events.ts";
import { createLogger } from "../logger/logger.ts";
import type { CandidateFigures, ModelRequestHandler } from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";
import { Terminal } from "./ask.ts";
import { printRequestFailure } from "./attempts.ts";
import { type Command, EXIT_FAILED, EXIT_OK, parsedArguments } from "./command.ts";
import { modelHandlerFrom } from "./model-handler.ts";

const DEFAULT_PROMPT = "Say hello in one sentence.";
const DEFAULT_INSTRUCTIONS = "Answer plainly and briefly.";

export const testModel: Command = {
  name: "test-model",
  usage: "test-model [prompt] [--instructions '<text>']",
  summary:
    "Send a prompt to the model through the request handler and print its answer as it arrives.",
  async run(commandArguments, context) {
    const logger = createLogger(context.settings.log);
    const handler = modelHandlerFrom(context, logger);
    const request = await modelRequestFrom(commandArguments);
    const secretValues = context.settings.log.secretValues ?? [];
    try {
      return await context.withDatabase((database) =>
        runAndPrint(request, handler, new RunRecorder(database, secretValues)),
      );
    } finally {
      // The path of the log first: it is what a person needs if anything after it goes wrong.
      console.log(`Log: ${logger.filePath}`);
      printFigures(handler.figures());
    }
  },
};

/** One run of the hello graph under a new key, which is printed first. */
async function runAndPrint(
  request: ModelRequest,
  handler: ModelRequestHandler,
  recorder: RunRecorder,
): Promise<number> {
  const runKey = randomUUID();
  console.log(`Run: ${runKey}`);
  try {
    const answer = await runHello(
      { runKey, request },
      { handler, recorder, onEvent: new StatusPrinter().print },
    );
    printAnswer(answer);
    return EXIT_OK;
  } catch (error) {
    printFailure(error);
    return EXIT_FAILED;
  }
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
