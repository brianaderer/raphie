// The parts of what a command prints that differ on every run, each with its placeholder.
const PARTS_THAT_VARY: readonly [RegExp, string][] = [
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<id>"],
  [/\b\d+ ms\b/g, "<n> ms"],
  [/^Log: .*$/, "Log: <path>"],
];

/** What a command printed, line by line, with the parts that vary by run put as placeholders. */
export function outcomeLines(printed: string): string[] {
  const lines = printed.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines.map(withPlaceholders);
}

function withPlaceholders(line: string): string {
  return PARTS_THAT_VARY.reduce(
    (each, [part, placeholder]) => each.replace(part, placeholder),
    line,
  );
}
