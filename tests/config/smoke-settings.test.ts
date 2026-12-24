import { describe, expect, test } from "vitest";
import { InvalidSettingError, readSmokeSettings } from "../../src/config/config.ts";

const NOTHING_SET = {};

describe("the smoke suite's settings", () => {
  test("have their defaults when nothing is set: five passes, no limit, no prices", () => {
    expect(readSmokeSettings(NOTHING_SET)).toEqual({
      passesPerCase: 5,
      prices: {},
      resultsDirectory: "evals/results",
    });
  });

  test("SMOKE_PASSES_PER_CASE sets the passes, and must be a whole number above zero", () => {
    expect(readSmokeSettings({ SMOKE_PASSES_PER_CASE: "2" }).passesPerCase).toBe(2);
    expect(() => readSmokeSettings({ SMOKE_PASSES_PER_CASE: "0" })).toThrow(
      /SMOKE_PASSES_PER_CASE/,
    );
  });

  test("SMOKE_LIMIT_USD sets the spending limit in dollars", () => {
    expect(readSmokeSettings({ SMOKE_LIMIT_USD: "0.50" }).limitUsd).toBe(0.5);
  });

  test.each(["", "free", "-1", "0"])("a limit of %j is refused, naming the variable", (value) => {
    const read = () => readSmokeSettings({ SMOKE_LIMIT_USD: value });
    expect(read).toThrow(InvalidSettingError);
    expect(read).toThrow(/SMOKE_LIMIT_USD/);
  });

  test("SMOKE_PRICES gives each model's dollars per million input tokens, and output tokens when it writes", () => {
    const prices = readSmokeSettings({
      SMOKE_PRICES: "gpt-5.5=1.25/10, text-embedding-3-small=0.02",
    }).prices;
    expect(prices).toEqual({
      "gpt-5.5": { inputPerMillion: 1.25, outputPerMillion: 10 },
      "text-embedding-3-small": { inputPerMillion: 0.02, outputPerMillion: 0 },
    });
  });

  test.each(["gpt-5.5", "gpt-5.5=", "gpt-5.5=cheap", "=1/2", "gpt-5.5=1/2/3"])(
    "prices written as %j are refused, naming the variable",
    (value) => {
      const read = () => readSmokeSettings({ SMOKE_PRICES: value });
      expect(read).toThrow(InvalidSettingError);
      expect(read).toThrow(/SMOKE_PRICES/);
    },
  );

  test("SMOKE_RESULTS_DIRECTORY sets where the results are written", () => {
    expect(readSmokeSettings({ SMOKE_RESULTS_DIRECTORY: "/tmp/r" }).resultsDirectory).toBe(
      "/tmp/r",
    );
  });
});
