import { salutationsIn } from "../guards/conditions/no-salutation-in-body.ts";
import type { EmailFrame } from "../guards/guards.ts";
import { isKnownPrefix } from "../guards/sentences.ts";
import { wordsOf } from "../text/words.ts";
import { type EmailInputs, Tone } from "./email-state.ts";

/**
 * The greeting and the sign-off, which the program adds and the model never writes
 * (plans/10-agent.md), exactly as the brief's two examples have them: "Hi", the recipient's first
 * name and a comma on a line of its own; then the body; then "Best," for the direct tone or
 * "Warm regards," for the warm one, and "Raphie" on the next line. There is no subject line. The
 * first name is the first word of the name the person typed, after any titles; titles with one
 * word after them are greeted whole, since that word is a family name, and so is a couple typed
 * as two titles joined by "and" or "&".
 *
 * A body that already holds a salutation is refused rather than wrapped, so a greeting or a
 * sign-off is never doubled. The guards reject such a draft first, with the condition that
 * recognises one (src/guards/conditions/no-salutation-in-body.ts); this refusal is the last line
 * of defence for a caller that skips the guards.
 */

export class SalutationInBodyError extends Error {
  constructor(where: string) {
    super(`The model's body ${where}, which the program adds itself; it was not wrapped.`);
    this.name = "SalutationInBodyError";
  }
}

export type SalutationInputs = Pick<EmailInputs, "recipientName" | "tone">;

/** Who signs every email. */
export const SENDER = "Raphie";
const SIGN_OFFS: Record<Tone, string> = {
  [Tone.Direct]: "Best,",
  [Tone.Warm]: "Warm regards,",
};
const BLANK_LINE = "\n\n";
// After a title these mean two people, as in "Mr. and Mrs. Smith", so neither is a first name.
const WORDS_THAT_JOIN_A_COUPLE = new Set(["and", "&"]);

export function withSalutation(body: string, inputs: SalutationInputs): string {
  const trimmedBody = body.trim();
  refuseASalutationIn(trimmedBody);
  const { opening, closing } = salutationFrame(inputs);
  return [opening, trimmedBody, closing].join(BLANK_LINE);
}

/** The greeting and the sign-off alone, as the guards are handed them to check the whole email. */
export function salutationFrame(inputs: SalutationInputs): EmailFrame {
  return {
    opening: `Hi ${firstNameOf(inputs.recipientName)},`,
    closing: `${SIGN_OFFS[inputs.tone]}\n${SENDER}`,
  };
}

/** The name the greeting uses, which the smoke suite's check looks for (src/evals/checks.ts). */
export function firstNameOf(recipientName: string): string {
  const words = wordsOf(recipientName);
  const titleCount = countOfLeadingTitles(words);
  const [firstName, ...familyNames] = words.slice(titleCount);
  if (firstName === undefined || familyNames.length === 0) return words.join(" ");
  if (titleCount > 0 && joinsACouple(firstName)) return words.join(" ");
  return firstName;
}

function joinsACouple(word: string): boolean {
  return WORDS_THAT_JOIN_A_COUPLE.has(word.toLowerCase());
}

function countOfLeadingTitles(words: readonly string[]): number {
  const firstThatIsNoTitle = words.findIndex((word) => !isKnownPrefix(word));
  return firstThatIsNoTitle === -1 ? words.length : firstThatIsNoTitle;
}

function refuseASalutationIn(body: string): void {
  const [found] = salutationsIn(body, SENDER);
  if (found !== undefined) throw new SalutationInBodyError(found.place);
}
