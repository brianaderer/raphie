import { isDeepStrictEqual } from "node:util";

/** Where two bodies first differ, and a short stretch of each side there, written as JSON. */
export interface Difference {
  path: string;
  recorded: string;
  sent: string;
}

// Enough of each side to recognise the place, short enough to read in a failure message.
const STRETCH_AROUND = 40;

/** The first place, depth first and in the recorded body's order, where the two differ. */
export function firstDifference(recorded: unknown, sent: unknown, path = "body"): Difference {
  if (isPlainObject(recorded) && isPlainObject(sent))
    return firstDifferenceOfObjects(recorded, sent, path);
  if (Array.isArray(recorded) && Array.isArray(sent))
    return firstDifferenceOfLists(recorded, sent, path);
  if (typeof recorded === "string" && typeof sent === "string") {
    return { path, ...stretchesWhereTextsDiffer(recorded, sent) };
  }
  return {
    path,
    recorded: shortened(JSON.stringify(recorded)),
    sent: shortened(JSON.stringify(sent)),
  };
}

function firstDifferenceOfObjects(
  recorded: Record<string, unknown>,
  sent: Record<string, unknown>,
  path: string,
): Difference {
  const names = [...new Set([...Object.keys(recorded), ...Object.keys(sent)])];
  const name = names.find((each) => !isDeepStrictEqual(recorded[each], sent[each]));
  if (name === undefined) return { path, recorded: "(the same)", sent: "(the same)" };
  return firstDifference(recorded[name], sent[name], `${path}.${name}`);
}

function firstDifferenceOfLists(recorded: unknown[], sent: unknown[], path: string): Difference {
  const longest = Math.max(recorded.length, sent.length);
  for (let index = 0; index < longest; index++) {
    if (!isDeepStrictEqual(recorded[index], sent[index])) {
      return firstDifference(recorded[index], sent[index], `${path}[${index}]`);
    }
  }
  return { path, recorded: "(the same)", sent: "(the same)" };
}

function stretchesWhereTextsDiffer(recorded: string, sent: string) {
  let at = 0;
  while (at < recorded.length && recorded[at] === sent[at]) at++;
  const from = Math.max(0, at - STRETCH_AROUND);
  const stretchOf = (text: string) => JSON.stringify(text.slice(from, at + STRETCH_AROUND));
  return { recorded: stretchOf(recorded), sent: stretchOf(sent) };
}

function shortened(json: string | undefined): string {
  if (json === undefined) return "(nothing)";
  return json.length > 2 * STRETCH_AROUND ? `${json.slice(0, 2 * STRETCH_AROUND)}…` : json;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
