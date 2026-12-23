import { type Condition, issueOf, verdictOf } from "../condition.ts";

/**
 * The body the model writes carries no greeting and no sign-off, because the program adds both
 * (plans/10-agent.md, The salutation). Not one of the brief's six: it checks the draft as the
 * model wrote it, not the whole email, since the whole email always holds the program's own
 * greeting and sign-off.
 *
 * A salutation is recognised by its shape, not its words: a greeting line and a sign-off line are
 * short lines ending in a comma, which no paragraph of prose does; the greeting is the body's
 * first line, the sign-off one of its last two, and the sender's name may close it alone.
 */

export enum SalutationPlace {
  Opening = "opens with a greeting",
  Closing = "closes with a sign-off",
}

export interface FoundSalutation {
  place: SalutationPlace;
  line: string;
}

const SALUTATION_LINE_END = ",";
const LINES_A_SIGN_OFF_TAKES = 2;

const EXPLANATIONS: Record<SalutationPlace, string> = {
  [SalutationPlace.Opening]:
    "This line opens the body as a greeting, which the program adds itself.",
  [SalutationPlace.Closing]:
    "This line closes the body as a sign-off, which the program adds itself.",
};

export function noSalutationInBody(sender: string): Condition {
  const condition: Condition = {
    name: "no salutation in the body",
    rule: "The body carries no greeting and no sign-off, because the program adds both",
    async check(_email, draft) {
      const issues = salutationsIn(draft, sender).map(({ place, line }) =>
        issueOf(condition, line, EXPLANATIONS[place]),
      );
      return verdictOf(condition, issues);
    },
  };
  return condition;
}

/** The greeting line the body opens with and the sign-off line it closes with, those it has. */
export function salutationsIn(body: string, sender: string): FoundSalutation[] {
  const lines = body
    .trim()
    .split("\n")
    .map((line) => line.trim());
  const opening = lines.slice(0, 1).filter(isSalutationLine);
  const signOffLines = lines.slice(-LINES_A_SIGN_OFF_TAKES).filter(isSalutationLine);
  const senderLine = lines.slice(-1).filter((line) => line === sender);
  const closing = [...signOffLines, ...senderLine].slice(0, 1);
  return [
    ...opening.map((line) => ({ place: SalutationPlace.Opening, line })),
    ...closing.map((line) => ({ place: SalutationPlace.Closing, line })),
  ];
}

function isSalutationLine(line: string): boolean {
  return line.endsWith(SALUTATION_LINE_END);
}
