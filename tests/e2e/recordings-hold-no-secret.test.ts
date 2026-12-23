import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { RECORDINGS_FOLDER } from "./support/end-to-end-case.ts";
import { secretShapesIn } from "./support/secret-shapes.ts";

const COMMITTED = readdirSync(RECORDINGS_FOLDER).filter((name) => name.endsWith(".json"));

describe("what a secret looks like in a recording", () => {
  test("a planted key, an authorization field and a header block are each found", () => {
    const planted = JSON.stringify({
      headers: { Authorization: "Bearer x" },
      body: "sk-proj-abcdefghijklmnopqrstuvwxyz0123",
    });
    expect(secretShapesIn(planted)).toEqual([
      "an Authorization field",
      "a block of headers",
      "a value of the form of an OpenAI key",
    ]);
  });

  test("a recording's ordinary text is not taken for one", () => {
    const ordinary = JSON.stringify({
      body: { input: "Ask about desk-staffing and risk-scoring." },
    });
    expect(secretShapesIn(ordinary)).toEqual([]);
  });
});

describe("the committed recordings", () => {
  test("there is at least one, so the check below has something to read", () => {
    expect(COMMITTED.length).toBeGreaterThan(0);
  });

  test.each(COMMITTED)("%s holds nothing of the form of a secret", (name) => {
    expect(secretShapesIn(readFileSync(join(RECORDINGS_FOLDER, name), "utf8"))).toEqual([]);
  });
});
