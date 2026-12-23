import { describe, expect, test } from "vitest";
import { EndToEndMode, EndToEndModeError, readEndToEndPath } from "./support/mode.ts";

const KEY = "sk-test-key-of-forty-characters-long-xxxxx";

describe("which path the end-to-end tests take", () => {
  test("no setting is the cold path, and it needs no key", () => {
    expect(readEndToEndPath({})).toEqual({ mode: EndToEndMode.Cold });
  });

  test("each of the three values is taken", () => {
    const withKey = { OPENAI_API_KEY: KEY };
    expect(readEndToEndPath({ E2E_MODE: "cold" }).mode).toBe(EndToEndMode.Cold);
    expect(readEndToEndPath({ ...withKey, E2E_MODE: "hot" }).mode).toBe(EndToEndMode.Hot);
    expect(readEndToEndPath({ ...withKey, E2E_MODE: "record" }).mode).toBe(EndToEndMode.Record);
  });

  test("the cold path never carries the developer's key, even when one is set", () => {
    expect(readEndToEndPath({ OPENAI_API_KEY: KEY })).toEqual({ mode: EndToEndMode.Cold });
  });

  test("the hot and record paths carry the key they will hand the program", () => {
    expect(readEndToEndPath({ OPENAI_API_KEY: KEY, E2E_MODE: "hot" }).apiKey).toBe(KEY);
  });

  test("any other value is refused, naming the setting and its three values", () => {
    expect(() => readEndToEndPath({ E2E_MODE: "warm" })).toThrow(
      new EndToEndModeError('E2E_MODE is "warm". It is one of cold, hot or record.'),
    );
  });

  test.each(["hot", "record"])("the %s path is refused in CI, key or no key", (mode) => {
    expect(() => readEndToEndPath({ E2E_MODE: mode, CI: "true", OPENAI_API_KEY: KEY })).toThrow(
      /never runs in CI/,
    );
  });

  test.each(["hot", "record"])("the %s path is refused without a key", (mode) => {
    expect(() => readEndToEndPath({ E2E_MODE: mode, OPENAI_API_KEY: " " })).toThrow(
      /needs OPENAI_API_KEY/,
    );
  });
});
