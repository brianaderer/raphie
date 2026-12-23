import type { GuardsIssue } from "../events/events.ts";
import type { EmailFrame } from "../guards/guards.ts";
import { type EmailInputs, Tone } from "./email-state.ts";

/**
 * The greeting and the sign-off, which the program adds and the model never writes
 * (plans/10-agent.md), exactly as the brief's two examples have them: "Hi", the recipient's first
 * name and a comma on a line of its own; then the body; then "Best," for the direct tone or
 * "Warm regards," for the warm one, and "Raphie" on the next line. There is no subject line. The
 * first name is the first word of the name the person typed.
 *
 * A body that already holds a salutation is refused rather than wrapped, so a greeting or a
 * sign-off is never doubled. It is recognised by shape, not by its words: a greeting line and a
 * sign-off line are short lines ending in a comma, which no paragraph of prose does, and the
 * sign-off may be followed by a name on a line of its own.
 */

export class SalutationInBodyError extends Error {
  constructor(where: string) {
    super(`The model's body ${where}, which the program adds itself; it was not wrapped.`);
    this.name = "SalutationInBodyError";
  }
}

export type SalutationInputs = Pick<EmailInputs, "recipientName" | "tone">;

const SENDER = "Raphie";
const SIGN_OFFS: Record<Tone, string> = {
  [Tone.Direct]: "Best,",
  [Tone.Warm]: "Warm regards,",
};
const BLANK_LINE = "\n\n";
const SALUTATION_LINE_END = ",";
const LINES_A_SIGN_OFF_TAKES = 2;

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

function firstNameOf(recipientName: string): string {
  return recipientName.trim().split(/\s+/)[0] ?? "";
}

/**
 * A salutation in the body, as the guards' issue the model is shown when its draft is sent back
 * (plans/10-agent.md, The salutation). None when the body has none.
 */
export function salutationIssuesIn(body: string): GuardsIssue[] {
  return salutationsIn(body.trim()).map(({ place, line }) => ({
    condition: SALUTATION_CONDITION,
    rule: SALUTATION_RULE,
    excerpt: line,
    explanation: `${EXPLANATIONS[place]}, which the program adds itself.`,
  }));
}

const SALUTATION_CONDITION = "no salutation in the body";
const SALUTATION_RULE =
  "The body carries no greeting and no sign-off, because the program adds both.";

enum SalutationPlace {
  Opening = "opens with a greeting",
  Closing = "closes with a sign-off",
}

const EXPLANATIONS: Record<SalutationPlace, string> = {
  [SalutationPlace.Opening]: "This line opens the body as a greeting",
  [SalutationPlace.Closing]: "This line closes the body as a sign-off",
};

interface FoundSalutation {
  place: SalutationPlace;
  line: string;
}

function refuseASalutationIn(body: string): void {
  const [found] = salutationsIn(body);
  if (found !== undefined) throw new SalutationInBodyError(found.place);
}

/** The greeting line the body opens with and the sign-off line it closes with, those it has. */
function salutationsIn(body: string): FoundSalutation[] {
  const lines = body.split("\n").map((line) => line.trim());
  const opening = lines.slice(0, 1).filter(isSalutationLine);
  const signOffLines = lines.slice(-LINES_A_SIGN_OFF_TAKES).filter(isSalutationLine);
  const senderLine = lines.slice(-1).filter((line) => line === SENDER);
  const closing = [...signOffLines, ...senderLine];
  return [
    ...opening.map((line) => ({ place: SalutationPlace.Opening, line })),
    ...closing.slice(0, 1).map((line) => ({ place: SalutationPlace.Closing, line })),
  ];
}

function isSalutationLine(line: string): boolean {
  return line.endsWith(SALUTATION_LINE_END);
}
