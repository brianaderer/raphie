import { savedCheckpointsIn } from "../agent/checkpointer.ts";
import { savedRun } from "../agent/saved-runs.ts";
import type { Database } from "../database/database.ts";
import {
  type RecordedPrompt,
  type RunResult,
  recordedPrompts,
  resultOf,
  type WrittenEmail,
} from "../database/recorded-prompts.ts";
import { withSecretValuesRemoved } from "../logger/secrets.ts";
import { InputEndedError, Terminal } from "./ask.ts";
import { type Command, EXIT_FAILED, EXIT_OK, parsedArguments, UsageError } from "./command.ts";

/**
 * The email viewer (plans/13-email-viewer.md): the recorded prompts, newest first, and what the
 * chosen one produced. It only reads: it calls no model, writes no file and changes no row.
 *
 * An email run is shown from its row in the emails table, which the email graph's last step
 * writes. For a run that succeeded and has none, what its graph saved is shown instead, read
 * with that graph: the hello graph's answer, or the email of an email run recorded before the
 * graph stored one.
 */

const NOTHING_RECORDED = "Nothing has been recorded yet: no prompt has been given to the tool.";
// Long enough to tell prompts apart on one line of a terminal.
const LONGEST_LISTED_PROMPT = 60;
const CUT_SHORT = "…";

/**
 * Where the viewer reads from, with the secret values it must never print. What it shows was
 * typed by a person or written by a model, either of which can have repeated a key, and the
 * saved checkpoints are stored without their secrets removed.
 */
interface Records {
  database: Database;
  secretValues: readonly string[];
}

export const showEmail: Command = {
  name: "show-email",
  usage: "show-email [run key]",
  summary:
    "List the recorded prompts and show the email one produced (for test-model's runs, the answer).",
  async run(commandArguments, context) {
    const runKey = runKeyGiven(commandArguments);
    const secretValues = context.settings.log.secretValues ?? [];
    return context.withDatabase((database) => {
      const records = { database, secretValues };
      return runKey === undefined ? chooseAndShow(records) : show(runKey, records);
    });
  },
};

function runKeyGiven(commandArguments: string[]): string | undefined {
  const { positionals } = parsedArguments(commandArguments, {});
  if (positionals.length > 1) throw new UsageError("show-email takes one run key at most.");
  return positionals[0];
}

async function chooseAndShow(records: Records): Promise<number> {
  const prompts = await recordedPrompts(records.database);
  if (prompts.length === 0) {
    console.log(NOTHING_RECORDED);
    return EXIT_OK;
  }
  const terminal = new Terminal();
  try {
    return await show(await chosenFrom(prompts, records.secretValues, terminal), records);
  } catch (error) {
    if (!(error instanceof InputEndedError)) throw error;
    return EXIT_OK;
  } finally {
    terminal.close();
  }
}

/** Shows the list and asks until the answer is a number on it. */
async function chosenFrom(
  prompts: RecordedPrompt[],
  secretValues: readonly string[],
  terminal: Terminal,
): Promise<string> {
  for (;;) {
    printList(prompts, secretValues);
    const answer = await terminal.answerTo(`Which one? (1-${prompts.length})`);
    const chosen = /^\d+$/.test(answer) ? prompts[Number(answer) - 1] : undefined;
    if (chosen) return chosen.runKey;
    console.log(`Expected a number from 1 to ${prompts.length}; "${answer}" is not on the list.`);
  }
}

function printList(prompts: RecordedPrompt[], secretValues: readonly string[]): void {
  console.log("Recorded prompts, newest first:");
  prompts.forEach((prompt, index) => {
    const when = prompt.askedAt.toISOString();
    const listed = withSecretValuesRemoved(listedPromptOf(prompt), secretValues);
    console.log(`${index + 1}. ${when}  ${prompt.state.padEnd(10)}  ${listed}`);
  });
}

async function show(runKey: string, records: Records): Promise<number> {
  const result = await resultOf(records.database, runKey);
  printHeading(result.prompt);
  const { outcome } = result;
  switch (outcome.kind) {
    case "email":
      return printEmail(outcome, records.secretValues);
    case "no email":
      return printSavedAnswer(result, records);
    case "failed":
      return printFailure(result, outcome.failure, records);
    case "unfinished":
      return printUnfinished(runKey);
  }
}

function printHeading(prompt: RecordedPrompt): void {
  console.log(`Run: ${prompt.runKey}`);
  console.log(`Asked: ${prompt.askedAt.toISOString()}`);
  console.log(`State: ${prompt.state}`);
}

/** The body goes out last and exactly as stored: nothing added after it, nothing trimmed. */
function printEmail(email: WrittenEmail, secretValues: readonly string[]): number {
  const shown = (text: string) => withSecretValuesRemoved(text, secretValues);
  console.log(shown(`To: ${email.recipientName}, ${email.companyName}`));
  console.log(shown(`Tone: ${email.tone}`));
  console.log(shown(`Description: ${email.companyDescription}`));
  process.stdout.write(shown(`\n${email.body}`));
  return EXIT_OK;
}

async function printSavedAnswer(result: RunResult, records: Records): Promise<number> {
  const answer = await savedRunOf(result.prompt, records.database).result();
  const shown = (text: string) => withSecretValuesRemoved(text, records.secretValues);
  console.log(shown(`Prompt: ${promptTextOf(result.prompt.input)}`));
  process.stdout.write(shown(`\n${answer}`));
  return EXIT_OK;
}

async function printFailure(result: RunResult, failure: string, records: Records): Promise<number> {
  const { runKey } = result.prompt;
  const step = await savedRunOf(result.prompt, records.database).stoppedAt();
  const shown = (text: string) => withSecretValuesRemoved(text, records.secretValues);
  console.log(shown(`Prompt: ${promptTextOf(result.prompt.input)}`));
  console.error(shown(`The run ${runKey} failed at the step ${step}: ${failure}`));
  return EXIT_FAILED;
}

function printUnfinished(runKey: string): number {
  console.error(
    `The run ${runKey} has not finished. List its checkpoints with: npm run cli -- list-checkpoints ${runKey}\n` +
      `and resume it from its last checkpoint with: npm run cli -- resume ${runKey}\n` +
      `or from one of them with: npm run cli -- resume ${runKey} --from <checkpoint id>`,
  );
  return EXIT_FAILED;
}

function savedRunOf(prompt: RecordedPrompt, database: Database) {
  return savedRun(prompt, savedCheckpointsIn(database));
}

function listedPromptOf(prompt: RecordedPrompt): string {
  const oneLine = promptTextOf(prompt.input).replaceAll(/\s+/g, " ");
  if (oneLine.length <= LONGEST_LISTED_PROMPT) return oneLine;
  return `${oneLine.slice(0, LONGEST_LISTED_PROMPT - CUT_SHORT.length)}${CUT_SHORT}`;
}

/**
 * What a run was asked, as text. A hello run was asked a model request, whose input is the
 * prompt; any other run's input is shown as it was recorded. An email run's own answers are
 * shown with its email.
 */
function promptTextOf(input: unknown): string {
  const prompt = (input as { input?: unknown } | null)?.input;
  return typeof prompt === "string" ? prompt : JSON.stringify(input);
}
