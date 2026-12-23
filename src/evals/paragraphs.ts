/**
 * How the suite cuts an email into its parts (plans/15-smoke-and-evals.md, The scores and Known
 * checks): paragraphs are cut at each empty line, and the body is what lies between the greeting
 * and the sign-off, which the program adds (src/agent/salutation.ts) with an empty line each side.
 */

const EMPTY_LINE = /\n[ \t]*\n/;
const PARAGRAPH_BREAK = "\n\n";

export function paragraphsOf(text: string): string[] {
  return text
    .split(EMPTY_LINE)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");
}

/** The email's paragraphs but its first, the greeting, and its last, the sign-off. */
export function bodyOfEmail(email: string): string {
  return paragraphsOf(email).slice(1, -1).join(PARAGRAPH_BREAK);
}
