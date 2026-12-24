import { globSync } from "node:fs";
import { describe, expect, test } from "vitest";
import unitConfig from "../../vitest.config.ts";
import endToEndConfig from "../../vitest.e2e.config.ts";

interface Collected {
  test?: { include?: string[]; exclude?: string[] };
}

/** The files a configuration's include and exclude patterns pick out, from the repository root. */
function filesCollectedBy(config: Collected): string[] {
  const exclude = config.test?.exclude ?? [];
  return globSync(config.test?.include ?? [], { exclude }).sort();
}

const END_TO_END_RUN = /^tests\/e2e\/.*\.e2e\.test\.ts$/;

describe("which runner collects the end-to-end runs", () => {
  test("npm test collects none of them, and still collects the module's own tests", () => {
    const collected = filesCollectedBy(unitConfig as Collected);
    expect(collected.filter((file) => END_TO_END_RUN.test(file))).toEqual([]);
    expect(collected).toContain("tests/e2e/replay-server.test.ts");
  });

  test("the end-to-end configuration collects them and nothing else", () => {
    const collected = filesCollectedBy(endToEndConfig as Collected);
    expect(collected).toContain("tests/e2e/test-model.e2e.test.ts");
    expect(collected.every((file) => END_TO_END_RUN.test(file))).toBe(true);
  });
});
