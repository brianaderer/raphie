import { createInterface, type Interface } from "node:readline";

/**
 * Asks the person questions at the terminal, one line each.
 *
 * Lines are kept as they arrive, because answers that are piped in all arrive at once and the
 * input then ends: a question asked after that would otherwise never be answered.
 */
export class Terminal {
  private readonly lines: Interface;
  private readonly unreadLines: string[] = [];
  private giveNextLine: ((line: string) => void) | undefined;
  private inputHasEnded = false;

  constructor() {
    this.lines = createInterface({ input: process.stdin });
    this.lines.on("line", (line) => this.take(line));
    this.lines.on("close", () => this.endInput());
  }

  /** The typed answer, or the default when the person only presses return or input has ended. */
  async ask(question: string, defaultAnswer = ""): Promise<string> {
    const shownDefault = defaultAnswer ? ` [${defaultAnswer}]` : "";
    process.stdout.write(`${question}${shownDefault}: `);
    return (await this.nextLine()).trim() || defaultAnswer;
  }

  close(): void {
    this.lines.close();
  }

  private nextLine(): Promise<string> {
    const waiting = this.unreadLines.shift();
    if (waiting !== undefined || this.inputHasEnded) return Promise.resolve(waiting ?? "");
    return new Promise((resolve) => {
      this.giveNextLine = resolve;
    });
  }

  private take(line: string): void {
    if (!this.giveNextLine) {
      this.unreadLines.push(line);
      return;
    }
    const give = this.giveNextLine;
    this.giveNextLine = undefined;
    give(line);
  }

  private endInput(): void {
    this.inputHasEnded = true;
    this.giveNextLine?.("");
  }
}
