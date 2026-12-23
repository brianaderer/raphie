import Mustache from "mustache";

/**
 * Fills a layout under src/agent/prompts/ (one of the *.layout.md files) with a segment's values.
 * The layouts are written for a reader: {name} is replaced by a value, and a block between
 * {#name} and {/name} on lines of their own is sent once per item of a list, once for any other
 * value that is present, and not at all for false, an empty list or a missing value. The
 * markers' own lines are not sent. A value is sent as it is, never escaped and never read as a
 * layout itself, so a draft holding braces or markup reaches the model unchanged. The layout's
 * opening HTML comment is for its reader and is not sent.
 */

export type LayoutValues = Record<string, unknown>;

const SINGLE_BRACES: [string, string] = ["{", "}"];
const OPENING_COMMENT = /^<!--[\s\S]*?-->\n/;

export function fillLayout(layout: string, values: LayoutValues): string {
  return Mustache.render(
    layout.replace(OPENING_COMMENT, ""),
    values,
    {},
    {
      tags: SINGLE_BRACES,
      escape: sentAsWritten,
    },
  );
}

function sentAsWritten(value: string): string {
  return value;
}
