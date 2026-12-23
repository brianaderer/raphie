/**
 * Keeping secrets out of the log, two ways.
 *
 * The main guard works on the finished line: every value of the program's own secrets is
 * replaced wherever it appears, whatever the shape of the data that carried it. The second
 * works on names, for secrets that are not ours and so cannot be known in advance, such as
 * a cookie a service sets.
 */

/**
 * The names whose values never reach the log. Matched whatever their capitalisation. A name is
 * added here when a new service brings a new secret. `Idempotency-Key` is not on the list: it
 * is not a secret, and the record must show that the attempts of one request shared it.
 */
const SECRET_NAMES = new Set([
  "authorization",
  "proxy-authorization",
  "openai_api_key",
  "x-api-key",
  "api-key",
  "cookie",
  "set-cookie",
]);
// Shorter than this, a value is too likely to be an ordinary word for replacing it to be safe.
const SHORTEST_SECRET = 8;
// Far deeper than any real answer. Beyond it a value is cut off, so that no answer, however
// it is nested, can cost its own line in the log.
const DEEPEST_SEARCHED = 100;
const TOO_DEEP = "[Too deep]";
const REPEAT_OF_AN_ENCLOSING_OBJECT = "[Circular]";

/** The line with every one of the given secret values replaced by its length. */
export function withSecretValuesRemoved(line: string, secretValues: readonly string[]): string {
  return secretValues.filter(isLongEnoughToSearchFor).reduce(withoutValue, line);
}

/**
 * A copy of plain data, such as withSecretsHidden gives, in which every one of the given secret
 * values is replaced by its length wherever it appears in a text or a name.
 */
export function withSecretValuesRemovedFrom(
  value: unknown,
  secretValues: readonly string[],
): unknown {
  if (typeof value === "string") return withSecretValuesRemoved(value, secretValues);
  if (Array.isArray(value))
    return value.map((item) => withSecretValuesRemovedFrom(item, secretValues));
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value).map(([name, held]) => [
    withSecretValuesRemoved(name, secretValues),
    withSecretValuesRemovedFrom(held, secretValues),
  ]);
  return Object.fromEntries(entries);
}

function isLongEnoughToSearchFor(secretValue: string): boolean {
  return secretValue.length >= SHORTEST_SECRET;
}

// A line is JSON, so a secret may be in it as JSON writes it (a quote as \") or as it is.
function withoutValue(line: string, secretValue: string): string {
  const asJsonWritesIt = JSON.stringify(secretValue).slice(1, -1);
  return line
    .replaceAll(asJsonWritesIt, hidden(secretValue))
    .replaceAll(secretValue, hidden(secretValue));
}

/** A copy of the value in which the value of every field named as a secret is replaced by its length. */
export function withSecretsHidden(value: unknown): unknown {
  return searched(value, []);
}

// One value that cannot be read costs only itself, never the line it is part of.
function searched(value: unknown, enclosing: readonly object[]): unknown {
  try {
    return searchedOrThrown(value, enclosing);
  } catch (error) {
    return `[Unreadable: ${error instanceof Error ? error.name : "error"}]`;
  }
}

// `enclosing` is the chain of objects the search is inside, so one that holds itself is
// marked and not followed for ever, while one that merely appears twice is written twice.
function searchedOrThrown(value: unknown, enclosing: readonly object[]): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (enclosing.includes(value)) return REPEAT_OF_AN_ENCLOSING_OBJECT;
  if (enclosing.length >= DEEPEST_SEARCHED) return TOO_DEEP;
  const within = [...enclosing, value];
  if (Array.isArray(value)) return value.map((item) => searched(item, within));
  if (writesItself(value)) return searched(value.toJSON(), within);
  const entries = Object.entries(plainFormOf(value)).map(([name, held]) => [
    name,
    isSecretName(name) ? hidden(held) : searched(held, within),
  ]);
  return Object.fromEntries(entries);
}

function writesItself(value: object): value is { toJSON(): unknown } {
  return typeof (value as { toJSON?: unknown }).toJSON === "function";
}

// What an error says is not among its own entries, so it is set beside whatever it carries.
function plainFormOf(value: object): Record<string, unknown> {
  if (!(value instanceof Error)) return value as Record<string, unknown>;
  const carried: Record<string, unknown> = { ...value };
  return { ...carried, name: value.name, message: value.message, stack: value.stack };
}

function isSecretName(name: string): boolean {
  return SECRET_NAMES.has(name.trim().toLowerCase());
}

function hidden(secret: unknown): string {
  return `[hidden, ${lengthOf(secret)} characters]`;
}

function lengthOf(secret: unknown): number | string {
  try {
    return String(secret).length;
  } catch {
    return "unknown";
  }
}
