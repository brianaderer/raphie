/** Turns the log's JSON lines into text a person can read. The file itself stays JSON. */

const UNREADABLE_MARK = "?? not a log line: ";
const SHORT_ID_LENGTH = 8;
const LONGEST_LEVEL_NAME = "trace".length;
const FIELD_INDENT = "    ";
const JSON_INDENT = 2;
/** Shown in the line's heading, or the same on every line of a run, so not repeated as fields. */
const FIELDS_NOT_LISTED = new Set(["time", "level", "event", "runId", "requestId"]);

interface LogLine {
  time: string;
  level: string;
  event: string;
  requestId?: string;
  [field: string]: unknown;
}

export function renderLogLine(rawLine: string): string {
  const line = parsed(rawLine);
  if (!line) return `${UNREADABLE_MARK}${rawLine}`;
  return [heading(line), ...fieldLines(line)].join("\n");
}

function parsed(rawLine: string): LogLine | undefined {
  try {
    const value: unknown = JSON.parse(rawLine);
    return isLogLine(value) ? value : undefined;
  } catch {
    // A run that was interrupted can leave half a line; it is shown as it is, not dropped.
    return undefined;
  }
}

function isLogLine(value: unknown): value is LogLine {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return ["time", "level", "event"].every((field) => typeof candidate[field] === "string");
}

function heading(line: LogLine): string {
  const time = line.time.replace("T", " ");
  const level = line.level.toUpperCase().padEnd(LONGEST_LEVEL_NAME);
  const request = line.requestId ? `  [${line.requestId.slice(0, SHORT_ID_LENGTH)}]` : "";
  return `${time}  ${level}  ${line.event}${request}`;
}

function fieldLines(line: LogLine): string[] {
  return Object.entries(line)
    .filter(([name]) => !FIELDS_NOT_LISTED.has(name))
    .map(([name, value]) => `${FIELD_INDENT}${name}: ${rendered(value)}`);
}

function rendered(value: unknown): string {
  if (typeof value !== "object" || value === null) return String(value);
  return JSON.stringify(value, null, JSON_INDENT).replaceAll("\n", `\n${FIELD_INDENT}`);
}
