import { afterEach, describe, expect, test, vi } from "vitest";
import { showFailure } from "../../src/cli/email-outcome.ts";
import { ConditionCouldNotRunError } from "../../src/guards/guards.ts";
import type { ModelCandidate } from "../../src/model/chooser.ts";
import { ModelAnswerEmptyError } from "../../src/model/handler.ts";

// A condition whose own code raises cannot be caused from outside the process, so this path is
// driven through the function write-email calls when its run fails.

afterEach(() => {
  vi.restoreAllMocks();
});

function linesShownFor(failure: unknown): string[] {
  const shown: string[] = [];
  vi.spyOn(console, "error").mockImplementation((line: unknown) => shown.push(String(line)));
  showFailure(failure, "run-1");
  return shown;
}

describe("write-email's failure, when a condition's code raises", () => {
  test("names the condition and its error, and says how to resume", () => {
    const failure = new ConditionCouldNotRunError("no em dash", new Error("broken"));
    expect(linesShownFor(failure)).toEqual([
      'The guards\' condition "no em dash" could not run: broken',
      "To resume it: npm run cli -- write-email --resume run-1",
    ]);
  });
});

describe("write-email's failure, when the model answers with no text", () => {
  test("says which model answered with nothing, and how to resume", () => {
    const candidate = { provider: { name: "openai" }, model: "m" } as ModelCandidate;
    expect(linesShownFor(new ModelAnswerEmptyError(candidate))).toEqual([
      "openai m answered with no text.",
      "To resume it: npm run cli -- write-email --resume run-1",
    ]);
  });
});

describe("write-email's failure, of a kind the program does not expect", () => {
  test("is raised, not shown as a run's failure", () => {
    expect(() => linesShownFor(new TypeError("a defect"))).toThrow(TypeError);
  });
});
