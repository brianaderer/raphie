import { createInterface, type Interface } from "node:readline";

/**
 * Asks the person questions at the terminal, one line each. The questions are written to
 * standard error, so standard output holds only what a command produces and can be piped.
 *
 * Lines are kept as they arrive, because answers that are piped in all arrive at once and the
 * input then ends: a question asked after that would otherwise never be answered.
 */

/** Input ended (Ctrl-D, or fewer lines piped in than questions) before the question was answered. */
export class InputEndedError extends Error {
  constructor(readonly question: string) {
    super(`Input ended before "${question}" was answered.`);
    this.name = "InputEndedError";
  }
}

export class Terminal {
  private readonly lines: Interface;
  private readonly unreadLines: string[] = [];
  private giveNextLine: ((line: string | undefined) => void) | undefined;
  private inputHasEnded = false;

  constructor() {
    this.lines = createInterface({ input: process.stdin });
    this.lines.on("line", (line) => this.take(line));
    this.lines.on("close", () => this.endInput());
  }

  /** The typed answer, or the default when the person only presses return or input has ended. */
  async ask(question: string, defaultAnswer = ""): Promise<string> {
    const shownDefault = defaultAnswer ? ` [${defaultAnswer}]` : "";
    process.stderr.write(`${question}${shownDefault}: `);
    return (await this.lineAfterTheQuestion())?.trim() || defaultAnswer;
  }

  /** The line typed, trimmed; raises `InputEndedError` when input ends before one is. */
  async answerTo(question: string): Promise<string> {
    process.stderr.write(`${question}: `);
    const line = await this.lineAfterTheQuestion();
    if (line === undefined) throw new InputEndedError(question);
    return line.trim();
  }

  close(): void {
    this.lines.close();
  }

  /**
   * The next line. Input that is not typed at a terminal is not echoed, so the question's line is
   * ended here, and whatever is written next starts a line of its own; so is input that ended.
   */
  private async lineAfterTheQuestion(): Promise<string | undefined> {
    const line = await this.nextLine();
    if (line === undefined || !process.stdin.isTTY) process.stderr.write("\n");
    return line;
  }

  /** The next line, or undefined once input has ended with no line left. */
  private nextLine(): Promise<string | undefined> {
    const waiting = this.unreadLines.shift();
    if (waiting !== undefined || this.inputHasEnded) return Promise.resolve(waiting);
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
    this.giveNextLine?.(undefined);
  }
}
