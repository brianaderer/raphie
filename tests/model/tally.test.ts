import { appendFileSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AttemptOutcomeKind } from "../../src/events/events.ts";
import { ModelCallTally } from "../../src/model/tally.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
let folder: string;

beforeEach(() => {
  folder = createScratchFolder("tally");
});

afterEach(() => {
  removeScratchFolder(folder);
});

function call(durationMs: number, outcome = AttemptOutcomeKind.Answered, model = "model-a") {
  return { provider: "openai", model, durationMs, outcome };
}

describe("the tally of model calls", () => {
  test("counts calls and failures for one provider and model", () => {
    const tally = new ModelCallTally({ directory: folder });
    tally.record(call(100));
    tally.record(call(300, AttemptOutcomeKind.AnsweredUnavailable));
    tally.record(call(200));
    expect(tally.figuresFor("openai", "model-a")).toMatchObject({ calls: 3, failures: 1 });
  });

  test("gives the share that failed", () => {
    const tally = new ModelCallTally({ directory: folder });
    tally.record(call(100, AttemptOutcomeKind.TimedOut));
    tally.record(call(100));
    tally.record(call(100));
    tally.record(call(100));
    expect(tally.figuresFor("openai", "model-a").failureShare).toBe(0.25);
  });

  test("gives the median and the slowest duration", () => {
    const tally = new ModelCallTally({ directory: folder });
    for (const durationMs of [900, 100, 300]) tally.record(call(durationMs));
    expect(tally.figuresFor("openai", "model-a")).toMatchObject({ medianMs: 300, slowestMs: 900 });
  });

  test("gives the median of an even number of calls as the middle two's mean", () => {
    const tally = new ModelCallTally({ directory: folder });
    for (const durationMs of [100, 200, 300, 400]) tally.record(call(durationMs));
    expect(tally.figuresFor("openai", "model-a").medianMs).toBe(250);
  });

  test("counts two models apart", () => {
    const tally = new ModelCallTally({ directory: folder });
    tally.record(call(100, AttemptOutcomeKind.Answered, "model-a"));
    tally.record(call(100, AttemptOutcomeKind.Answered, "model-b"));
    tally.record(call(100, AttemptOutcomeKind.Answered, "model-b"));
    expect(tally.figuresFor("openai", "model-a").calls).toBe(1);
    expect(tally.figuresFor("openai", "model-b").calls).toBe(2);
  });

  test("a model with no entries has zero calls, not an error", () => {
    const figures = new ModelCallTally({ directory: folder }).figuresFor("openai", "never-called");
    expect(figures).toEqual({ calls: 0, failures: 0, failureShare: 0, medianMs: 0, slowestMs: 0 });
  });

  test("a new tally over the same folder sees what an earlier one wrote", () => {
    new ModelCallTally({ directory: folder }).record(call(100));
    expect(new ModelCallTally({ directory: folder }).figuresFor("openai", "model-a").calls).toBe(1);
  });

  test("creates the folder when it is missing", () => {
    const missing = join(folder, "not", "there");
    new ModelCallTally({ directory: missing }).record(call(100));
    expect(readdirSync(missing)).toHaveLength(1);
  });

  test("leaves entries older than the window out of the figures and in the files", () => {
    const tenDaysAgo = new Date(Date.now() - 10 * MS_PER_DAY).toISOString();
    const oldFile = join(folder, `model-calls-${tenDaysAgo.slice(0, 10)}.log`);
    writeFileSync(oldFile, `${JSON.stringify({ time: tenDaysAgo, ...call(100) })}\n`);
    const tally = new ModelCallTally({ directory: folder, windowDays: 7 });
    tally.record(call(100));
    expect(tally.figuresFor("openai", "model-a").calls).toBe(1);
    expect(readFileSync(oldFile, "utf8")).toContain(tenDaysAgo);
  });

  test("leaves out an entry just past the window, in a file the window still reaches", () => {
    const windowStart = Date.now() - 7 * MS_PER_DAY;
    const justPast = new Date(windowStart - 60_000).toISOString();
    const file = join(
      folder,
      `model-calls-${new Date(windowStart).toISOString().slice(0, 10)}.log`,
    );
    writeFileSync(file, `${JSON.stringify({ time: justPast, ...call(100) })}\n`);
    expect(
      new ModelCallTally({ directory: folder, windowDays: 7 }).figuresFor("openai", "model-a")
        .calls,
    ).toBe(0);
  });

  test("covers seven days when no window is given", () => {
    const threeDaysAgo = new Date(Date.now() - 3 * MS_PER_DAY).toISOString();
    const file = join(folder, `model-calls-${threeDaysAgo.slice(0, 10)}.log`);
    writeFileSync(file, `${JSON.stringify({ time: threeDaysAgo, ...call(100) })}\n`);
    expect(new ModelCallTally({ directory: folder }).figuresFor("openai", "model-a").calls).toBe(1);
  });

  test("counts an entry inside the window from an earlier day", () => {
    const twoDaysAgo = new Date(Date.now() - 2 * MS_PER_DAY).toISOString();
    const file = join(folder, `model-calls-${twoDaysAgo.slice(0, 10)}.log`);
    writeFileSync(file, `${JSON.stringify({ time: twoDaysAgo, ...call(100) })}\n`);
    expect(
      new ModelCallTally({ directory: folder, windowDays: 7 }).figuresFor("openai", "model-a")
        .calls,
    ).toBe(1);
  });
});

describe("a tally whose files are damaged or cannot be written", () => {
  test("leaves a half-written line out and counts the rest", () => {
    const tally = new ModelCallTally({ directory: folder });
    tally.record(call(100));
    const [file = ""] = readdirSync(folder);
    appendFileSync(join(folder, file), '{"time":"2026-12-23T00:00:00.000Z","provider":"ope');
    expect(tally.figuresFor("openai", "model-a").calls).toBe(1);
  });

  test("leaves out a line that is JSON but not an entry", () => {
    const tally = new ModelCallTally({ directory: folder });
    tally.record(call(100));
    const [file = ""] = readdirSync(folder);
    const withoutADuration = {
      outcome: AttemptOutcomeKind.Answered,
      time: new Date().toISOString(),
      provider: "openai",
      model: "model-a",
    };
    appendFileSync(join(folder, file), `null\n[1,2]\n${JSON.stringify(withoutADuration)}\n`);
    expect(tally.figuresFor("openai", "model-a").calls).toBe(1);
  });

  test("says once that it cannot write, and does not stop the caller", () => {
    const blocked = join(folder, "a-file-not-a-folder");
    writeFileSync(blocked, "");
    const standardError = vi.spyOn(console, "error").mockImplementation(() => {});
    const tally = new ModelCallTally({ directory: blocked });
    expect(() => tally.record(call(100))).not.toThrow();
    tally.record(call(100));
    expect(standardError).toHaveBeenCalledTimes(1);
    expect(String(standardError.mock.calls[0]?.[0])).toContain(blocked);
    standardError.mockRestore();
  });
});
