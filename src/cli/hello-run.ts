import { checkpointerFor } from "../agent/checkpointer.ts";
import type { HelloAnswer, HelloParts } from "../agent/hello.ts";
import type { Database } from "../database/database.ts";
import { RunRecorder } from "../database/recorder.ts";
import { withSecretValuesRemoved } from "../logger/secrets.ts";
import { printRequestFailure } from "./attempts.ts";
import { type CommandContext, EXIT_FAILED, EXIT_OK, isForThePersonToFix } from "./command.ts";
import { RequestStatusPrinter, RunLine, RunOutput } from "./run-output.ts";

/**
 * One run of the agent's hello graph, printed as it goes, for the commands that start one
 * (test-model) or resume one (resume): the run's key first, the request's events and the text as
 * it arrives, then the provider, model and attempts, the log's path and the tally's figures.
 */

/** How the run is started, given the parts it needs: a new run, or a resume from a checkpoint. */
export type HelloStart = (parts: HelloParts) => Promise<HelloAnswer>;

/** Made before anything is asked, so a missing or malformed key is said at once. */
export class HelloRunPrinter {
  private readonly output: RunOutput;

  constructor(private readonly context: CommandContext) {
    this.output = new RunOutput(context);
  }

  /** Opens the database, runs and prints, and answers with the exit code. */
  async run(runKey: string, start: HelloStart): Promise<number> {
    return this.output.withLogShown(() =>
      this.context.withDatabase((database) => this.printedRun(database, runKey, start)),
    );
  }

  /** Runs and prints in a database already open, and answers with the exit code. */
  async runIn(database: Database, runKey: string, start: HelloStart): Promise<number> {
    return this.output.withLogShown(() => this.printedRun(database, runKey, start));
  }

  /**
   * A run with nothing left to do is not run again: its saved answer is printed, since no text
   * arrives as it is written.
   */
  private async printedRun(database: Database, runKey: string, start: HelloStart) {
    const { secretValues } = this.context.settings.log;
    const runLine = new RunLine(runKey);
    const printer = new RequestStatusPrinter(runLine, secretValues);
    try {
      const answer = await start({
        handler: this.output.handler,
        recorder: new RunRecorder(database, secretValues),
        checkpointer: await checkpointerFor(database),
        onEvent: printer.print,
      });
      runLine.printOnce();
      if (!printer.hasPrintedText) console.log(withSecretValuesRemoved(answer.text, secretValues));
      printAnswer(answer);
      return EXIT_OK;
    } catch (error) {
      if (isForThePersonToFix(error)) throw error;
      runLine.printOnce();
      printFailure(error, secretValues);
      return EXIT_FAILED;
    }
  }
}

function printAnswer(answer: HelloAnswer): void {
  console.log(`Provider: ${answer.provider}`);
  console.log(`Model: ${answer.model}`);
  console.log(`Attempts: ${answer.attempts}`);
}

function printFailure(error: unknown, secretValues: readonly string[]): void {
  if (!(error instanceof Error)) throw error;
  printRequestFailure(error, secretValues);
}
