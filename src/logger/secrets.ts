/**
 * Keeping secrets out of what the program writes, two ways.
 *
 * The main guard works on finished text, a log line or what is printed: every value of the
 * program's own secrets is replaced wherever it appears, whatever the shape of the data that
 * carried it. The second works on names, for secrets that are not ours and so cannot be known
 * in advance, such as a cookie a service sets.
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
export const SHORTEST_SECRET = 8;
// Far deeper than any real answer. Beyond it a value is cut off, so that no answer, however
// it is nested, can cost its own line in the log.
export const DEEPEST_SEARCHED = 100;
const TOO_DEEP = "[Too deep]";
const REPEAT_OF_AN_ENCLOSING_OBJECT = "[Circular]";

/** The text with every one of the given secret values replaced by a mark of its length. */
export function withSecretValuesRemoved(text: string, secretValues: readonly string[]): string {
  const forms = secretValues.filter(isLongEnoughToSearchFor).flatMap(formsWrittenOf);
  const covered = mergedSpans(forms.flatMap((form) => spansOf(form, text)));
  return covered.reduceRight(
    (result, { start, end }) =>
      result.slice(0, start) + markOfLength(end - start) + result.slice(end),
    text,
  );
}

function isLongEnoughToSearchFor(secretValue: string): boolean {
  return secretValue.length >= SHORTEST_SECRET;
}

// A log line is JSON, so a secret may be in it as JSON writes it (a quote as \"); printed text
// holds it as it is. The two are one form when the value holds nothing JSON writes differently.
function formsWrittenOf(secretValue: string): string[] {
  const asJsonWritesIt = JSON.stringify(secretValue).slice(1, -1);
  return [...new Set([secretValue, asJsonWritesIt])];
}

/** Where a piece of text starts and where it ends, as indexes into the whole. */
interface Span {
  start: number;
  end: number;
}

// Every place the form starts, including places that overlap an earlier one.
function spansOf(form: string, text: string): Span[] {
  const spans: Span[] = [];
  for (let start = text.indexOf(form); start !== -1; start = text.indexOf(form, start + 1)) {
    spans.push({ start, end: start + form.length });
  }
  return spans;
}

// Secrets that overlap, or one inside another, are covered as one stretch, so that removing one
// can never leave part of another in place.
function mergedSpans(spans: Span[]): Span[] {
  const inOrder = [...spans].sort((first, second) => first.start - second.start);
  const merged: Span[] = [];
  for (const span of inOrder) {
    const last = merged.at(-1);
    if (last !== undefined && span.start <= last.end) last.end = Math.max(last.end, span.end);
    else merged.push({ ...span });
  }
  return merged;
}

/** A copy of the value in which the value of every field named as a secret is replaced by its length. */
export function withSecretsHidden(value: unknown): unknown {
  return withSecretFieldsHidden(value, []);
}

// One value that cannot be read costs only itself, never the line it is part of.
function withSecretFieldsHidden(value: unknown, enclosing: readonly object[]): unknown {
  try {
    return withSecretFieldsHiddenOrThrown(value, enclosing);
  } catch (error) {
    return `[Unreadable: ${error instanceof Error ? error.name : "error"}]`;
  }
}

// `enclosing` is the chain of objects the search is inside, so one that holds itself is
// marked and not followed for ever, while one that merely appears twice is written twice.
function withSecretFieldsHiddenOrThrown(value: unknown, enclosing: readonly object[]): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (enclosing.includes(value)) return REPEAT_OF_AN_ENCLOSING_OBJECT;
  if (enclosing.length >= DEEPEST_SEARCHED) return TOO_DEEP;
  const enclosingWhatItHolds = [...enclosing, value];
  const hiddenWithin = (held: unknown) => withSecretFieldsHidden(held, enclosingWhatItHolds);
  if (Array.isArray(value)) return value.map(hiddenWithin);
  if (hasItsOwnJsonForm(value)) return hiddenWithin(value.toJSON());
  const fields = Object.entries(fieldsOf(value)).map(([name, fieldValue]) => [
    name,
    isSecretName(name) ? markOf(fieldValue) : hiddenWithin(fieldValue),
  ]);
  return Object.fromEntries(fields);
}

function hasItsOwnJsonForm(value: object): value is { toJSON(): unknown } {
  return typeof (value as { toJSON?: unknown }).toJSON === "function";
}

// What an error says is not among its own fields, so it is set beside whatever it carries.
function fieldsOf(value: object): Record<string, unknown> {
  if (!(value instanceof Error)) return value as Record<string, unknown>;
  const carried: Record<string, unknown> = { ...value };
  return { ...carried, name: value.name, message: value.message, stack: value.stack };
}

function isSecretName(name: string): boolean {
  return SECRET_NAMES.has(name.trim().toLowerCase());
}

function markOfLength(length: number | string): string {
  return `[hidden, ${length} characters]`;
}

function markOf(secret: unknown): string {
  return markOfLength(lengthOf(secret));
}

function lengthOf(secret: unknown): number | string {
  try {
    return String(secret).length;
  } catch {
    return "unknown";
  }
}
