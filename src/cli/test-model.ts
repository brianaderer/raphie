import { randomUUID } from "node:crypto";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import { readOpenAiBaseUrl, readOpenAiKey, readProviderLimits } from "../config/config.ts";
import { RunRecorder } from "../database/recorder.ts";
import { EventName, type RequestEvent } from "../events/events.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import {
  type CandidateFigures,
  type FinishedModelCall,
  type ModelAnswer,
  ModelRequestHandler,
} from "../model/handler.ts";
import type { ModelRequest } from "../model/provider.ts";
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
      return await context.withDatabase((database) =>
        completeAndRecord(request, handler, new RunRecorder(database)),
      );
    } finally {
      // The path of the log first: it is what a person needs if anything after it goes wrong.
      console.log(`Log: ${logger.filePath}`);
      printFigures(handler.figures());
    }
  },
};

/** The name the run's responses are filed under, for the one step this command takes. */
const STEP = "test-model";

/** One run of the request: recorded as started, each attempt stored, then marked as it ended. */
async function completeAndRecord(
  request: ModelRequest,
  handler: ModelRequestHandler,
  recorder: RunRecorder,
): Promise<number> {
  const runKey = randomUUID();
  await recorder.startRun(runKey, request);
  console.log(`Run: ${runKey}`);
  try {
    const answer = await handler.complete(request, {
      onEvent: new StatusPrinter().print,
      onCallFinished: (call) => storeAttempts(recorder, runKey, call),
    });
    await recorder.finishRun(runKey);
    printAnswer(answer);
    return EXIT_OK;
  } catch (error) {
    await recorder.failRun(runKey, String(error));
    printFailure(error);
    return EXIT_FAILED;
  }
}

async function storeAttempts(
  recorder: RunRecorder,
  runKey: string,
  call: FinishedModelCall,
): Promise<void> {
  const { provider, model, sent } = call;
  for (const attempt of call.attempts) {
    await recorder.storeResponse({
      runKey,
      step: STEP,
      service: `${provider} ${model}`,
      requestKey: attempt.idempotencyKey,
      attempt: attempt.attempt,
      request: sent,
      status: attempt.status,
      response: attempt.body ?? attempt.error,
      outcome: attempt.kind,
      durationMs: attempt.durationMs,
      sentAt: attempt.sentAt,
      answeredAt: attempt.answeredAt,
    });
  }
}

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
