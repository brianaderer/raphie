import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import config from "../../vitest.config.ts";

/**
 * The smoke suite calls live models, so nothing that `npm test` or `npm run check` runs may start
 * it (plans/15-smoke-and-evals.md, Never part of npm test). Its own tests run it against
 * stand-ins on this machine.
 */

const SCRIPTS: Record<string, string> = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
).scripts;

describe("the smoke suite is kept out of the tests", () => {
  test("the test runner collects only test files under tests/", () => {
    expect(config.test?.include).toEqual(["tests/**/*.test.ts"]);
  });

  test.each(["test", "check"])("the %s script does not start the suite", (name) => {
    expect(SCRIPTS[name]).not.toMatch(/smoke|src\/evals/);
  });

  test("the suite has its own scripts, which a person runs", () => {
    expect(SCRIPTS.smoke).toBe("tsx src/evals/smoke.ts");
    expect(SCRIPTS["smoke:compare"]).toBe("tsx src/evals/compare-results.ts");
  });
});
