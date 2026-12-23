import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { bringUpEmbeddedDatabase } from "../../src/database/embedded-postgres.ts";
import { freePort } from "./free-port.ts";

/**
 * Run once before the tests: one real Postgres for the whole run, in a folder of its own and on
 * a port of its own, so it never meets the developer's. Each test file makes its own database
 * in it (tests/support/database.ts), so files can run side by side.
 */
export default async function startTheTestsPostgres(project: TestProject) {
  const folder = mkdtempSync(join(tmpdir(), "raphie-test-postgres-"));
  const postgres = await bringUpEmbeddedDatabase({
    directory: join(folder, "data"),
    port: await freePort(),
    logFile: join(folder, "database.log"),
  });
  project.provide("postgresUrl", postgres.url);
  return async () => {
    await postgres.stop();
    rmSync(folder, { recursive: true, force: true });
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    postgresUrl: string;
  }
}
