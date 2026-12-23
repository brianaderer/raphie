import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * Every call to a language model goes through the request handler (plans/07, Invariant). It is
 * held by the linter, which `npm run check` runs: a package that talks to a model service may be
 * imported only under src/model/providers/. These tests prove the rule bites.
 */

const PROJECT_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const BIOME = join(PROJECT_ROOT, "node_modules", ".bin", "biome");
const MODEL_PACKAGES = ["openai", "@langchain/openai", "@langchain/anthropic", "@anthropic-ai/sdk"];

/**
 * The linter's verdict on one file's text at the given path, with the project's own settings.
 * The file is written to a scratch copy holding only those settings, never into the project.
 */
function lint(path: string, text: string) {
  const scratch = mkdtempSync(join(tmpdir(), "raphie-model-boundary-"));
  try {
    copyFileSync(join(PROJECT_ROOT, "biome.json"), join(scratch, "biome.json"));
    mkdirSync(dirname(join(scratch, path)), { recursive: true });
    writeFileSync(join(scratch, path), text);
    const result = spawnSync(BIOME, ["lint", "--vcs-enabled=false", path], {
      cwd: scratch,
      encoding: "utf8",
    });
    return { passed: result.status === 0, said: result.stdout + result.stderr };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function importing(packageName: string): string {
  return `import * as modelPackage from "${packageName}";\nexport const used = modelPackage;\n`;
}

describe("a package that talks to a model service", () => {
  test.each(MODEL_PACKAGES)("%s is refused outside src/model/providers/", (packageName) => {
    const verdict = lint("src/agent/a-step.ts", importing(packageName));
    expect(verdict.passed).toBe(false);
    expect(verdict.said).toContain("noRestrictedImports");
  });

  test.each(MODEL_PACKAGES)("%s is refused in a test too", (packageName) => {
    expect(lint("tests/agent/a-step.test.ts", importing(packageName)).passed).toBe(false);
  });

  test.each(MODEL_PACKAGES)("%s is allowed in a provider", (packageName) => {
    expect(lint("src/model/providers/a-provider.ts", importing(packageName)).passed).toBe(true);
  });
});
