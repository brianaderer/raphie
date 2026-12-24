// What would show a secret had reached a recording, whatever its value. A recording keeps no
// header at all (plans/16-end-to-end-tests.md), so a block of them is already wrong.
const SHAPES: readonly [RegExp, string][] = [
  [/"authorization"/i, "an Authorization field"],
  [/"headers"\s*:/i, "a block of headers"],
  [/sk-[A-Za-z0-9_-]{20,}/, "a value of the form of an OpenAI key"],
];

/** Which of the shapes of a secret the text holds, described for a person. */
export function secretShapesIn(text: string): string[] {
  return SHAPES.filter(([shape]) => shape.test(text)).map(([, description]) => description);
}
