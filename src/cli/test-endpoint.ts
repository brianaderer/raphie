import { hasCredentials } from "../config/config.ts";
import { createLogger } from "../logger/logger.ts";
import {
  createRequester,
  RequestBudgetSpentError,
  RequestRejectedError,
  type RequestResult,
} from "../requester/requester.ts";
import { Terminal } from "./ask.ts";
import { printRequestFailure } from "./attempts.ts";
import {
  type Command,
  type CommandContext,
  EXIT_FAILED,
  EXIT_OK,
  parsedArguments,
  UsageError,
} from "./command.ts";

const EXAMPLE_BODY = '{ "name": "Big Bet Sports" }';
const JSON_INDENT = 2;

interface EndpointCall {
  url: string;
  body: unknown;
}

export const testEndpoint: Command = {
  name: "test-endpoint",
  usage: "test-endpoint [url] [--body '<json>']",
  summary:
    "POST the body to the URL (the helper's, unless one is given) and print what comes back.",
  async run(commandArguments, context) {
    return callAndReport(
      await endpointCallFrom(commandArguments, context.settings.helperUrl),
      context,
    );
  },
};

async function endpointCallFrom(
  commandArguments: string[],
  helperUrl: string,
): Promise<EndpointCall> {
  const { values, positionals } = parsedArguments(commandArguments, { body: { type: "string" } });
  const terminal = new Terminal();
  try {
    const url = positionals[0] ?? (await terminal.ask("URL", helperUrl));
    const body = values.body ?? (await terminal.ask("Body, as JSON", EXAMPLE_BODY));
    return { url: checkedUrl(url), body: parsedBody(body) };
  } finally {
    terminal.close();
  }
}

function checkedUrl(url: string): string {
  if (!URL.canParse(url)) throw new UsageError(`"${url}" is not a URL.`);
  if (hasCredentials(url)) {
    throw new UsageError(
      "The URL carries a name and password, which would be written to the log. Give it without them.",
    );
  }
  return url;
}

function parsedBody(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new UsageError(`The body is not JSON: ${body}`);
  }
}

async function callAndReport(call: EndpointCall, context: CommandContext): Promise<number> {
  const { settings, helperStubScenario } = context;
  const logger = createLogger(settings.log);
  const requester = createRequester({ logger, policy: settings.requestPolicy });
  // Said first, so that no one mistakes a stand-in's answer for the real endpoint's.
  if (helperStubScenario && call.url === settings.helperUrl) {
    console.log(`The helper's stand-in is answering, playing "${helperStubScenario}".`);
  }
  console.log(`Sending POST ${call.url} ...`);
  try {
    printResult(await requester.send({ method: "POST", ...call }));
    return EXIT_OK;
  } catch (error) {
    printFailure(error, settings.log.secretValues);
    return EXIT_FAILED;
  } finally {
    console.log(`Log: ${logger.filePath}`);
  }
}

function printResult(result: RequestResult): void {
  const totalMs = result.attempts.reduce((total, attempt) => total + attempt.durationMs, 0);
  console.log(`Status: ${result.status}`);
  console.log(`Attempts: ${result.attempts.length}`);
  console.log(`Time in attempts: ${totalMs} ms`);
  console.log(JSON.stringify(result.body, null, JSON_INDENT));
}

function printFailure(error: unknown, secretValues: readonly string[]): void {
  const isRequestFailure =
    error instanceof RequestRejectedError || error instanceof RequestBudgetSpentError;
  if (!isRequestFailure) throw error;
  printRequestFailure(error, secretValues);
}
