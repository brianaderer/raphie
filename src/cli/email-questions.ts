import type { EmailInputs } from "../agent/email-state.ts";
import { InputEndedError, Terminal } from "./ask.ts";
import { UsageError } from "./command.ts";
import { type InputName, inputValueOf, RefusedAnswerError } from "./email-inputs.ts";

/**
 * The brief's four questions, in its order and words (docs/challenge-brief.md, section 3), asked
 * only for the inputs no option gave. An answer that cannot be used is refused with the reason
 * and the question asked again; input that ends first is the person's mistake, named.
 */

const QUESTIONS: readonly (readonly [InputName, string])[] = [
  ["recipientName", "Recipient's name"],
  ["companyName", "Company name"],
  ["companyDescription", "A short description of the company"],
  ["tone", "Tone (direct or warm)"],
];

export async function askForWhatIsMissing(given: Partial<EmailInputs>): Promise<EmailInputs> {
  const unanswered = QUESTIONS.filter(([name]) => given[name] === undefined);
  if (unanswered.length === 0) return given as EmailInputs;
  const terminal = new Terminal();
  try {
    const answers: Partial<EmailInputs> = { ...given };
    for (const [name, question] of unanswered) {
      Object.assign(answers, { [name]: await usableAnswer(terminal, name, question) });
    }
    return answers as EmailInputs;
  } catch (error) {
    if (error instanceof InputEndedError) throw new UsageError(error.message);
    throw error;
  } finally {
    terminal.close();
  }
}

async function usableAnswer(terminal: Terminal, name: InputName, question: string) {
  for (;;) {
    const answer = await terminal.answerTo(question);
    try {
      return inputValueOf(name, answer);
    } catch (error) {
      if (!(error instanceof RefusedAnswerError)) throw error;
      console.error(error.message);
    }
  }
}
