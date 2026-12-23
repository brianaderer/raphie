import { randomUUID } from "node:crypto";
import { runHello } from "../agent/hello.ts";
import type { ModelRequest } from "../model/provider.ts";
import { Terminal } from "./ask.ts";
import { type Command, parsedArguments } from "./command.ts";
import { HelloRunPrinter } from "./hello-run.ts";

const DEFAULT_PROMPT = "Say hello in one sentence.";
const DEFAULT_INSTRUCTIONS = "Answer plainly and briefly.";

/** Starts a new run of the hello graph, under a new key. A run is resumed with `resume`. */
export const testModel: Command = {
  name: "test-model",
  usage: "test-model [prompt] [--instructions '<text>']",
  summary:
    "Send a prompt to the model through the request handler and print its answer as it arrives.",
  async run(commandArguments, context) {
    const printer = new HelloRunPrinter(context);
    const request = await requestFrom(commandArguments);
    const runKey = randomUUID();
    return printer.run(runKey, (parts) => runHello({ runKey, request }, parts));
  },
};

async function requestFrom(commandArguments: string[]): Promise<ModelRequest> {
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
