// The parts of what a command prints that differ on every run, each with its placeholder.
const PARTS_THAT_VARY: readonly [RegExp, string][] = [
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<id>"],
  [/\b\d+(?:\.\d+)? ms\b/g, "<n> ms"],
  // A checkpoint is listed with the moment it was saved (src/cli/list-checkpoints.ts).
  [/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g, "<time>"],
  [/^Log: .*$/, "Log: <path>"],
  // A server on this machine, such as the helper's stand-in, listens on a free port.
  [/http:\/\/127\.0\.0\.1:\d+/g, "http://127.0.0.1:<port>"],
];

/** What a command printed, line by line, with the parts that vary by run put as placeholders. */
export function outcomeLines(printed: string): string[] {
  const lines = printed.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return placeholdersIn(lines);
}

/**
 * The lines with the parts that vary by run put as placeholders. Lines that already have them
 * come back the same, so a recording made before a placeholder was added still compares.
 */
export function placeholdersIn(lines: string[]): string[] {
  return lines.map(withPlaceholders);
}

function withPlaceholders(line: string): string {
  return PARTS_THAT_VARY.reduce(
    (each, [part, placeholder]) => each.replace(part, placeholder),
    line,
  );
}
