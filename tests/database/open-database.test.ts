import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { DatabaseUnreachableError } from "../../src/database/database.ts";
import { openDatabase } from "../../src/database/open-database.ts";
import { createTestDatabase, runQuery, tableNamesIn } from "../support/database.ts";
import { freePort } from "../support/free-port.ts";

const STARTS_POSTGRES = { timeout: 120_000 };
const PORT_NOTHING_ANSWERS_ON = 9;

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "raphie-open-database-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function embeddedIn(directory: string, port: number) {
  return { embedded: { directory, port } };
}

describe("opening the database", () => {
  test("given DATABASE_URL, connects to that database and brings it up to date", async () => {
    const url = await createTestDatabase();
    const opened = await openDatabase({ url, ...embeddedIn(join(folder, "unused"), 1) }, folder);
    await opened.close();
    expect(await tableNamesIn(url)).toContain("pipeline_runs");
  });

  test("given a DATABASE_URL nothing answers at, says it cannot reach it, and not the password", async () => {
    const url = `postgres://someone:a-password@127.0.0.1:${PORT_NOTHING_ANSWERS_ON}/raphie`;
    const failure = await openDatabase({ url, ...embeddedIn(folder, 1) }, folder).catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(DatabaseUnreachableError);
    expect(String(failure)).toContain(`127.0.0.1:${PORT_NOTHING_ANSWERS_ON}`);
    expect(String(failure)).not.toContain("a-password");
  });

  test(
    "with no DATABASE_URL, starts the tool's own Postgres, brings it up to date, and stops it on close",
    STARTS_POSTGRES,
    async () => {
      const port = await freePort();
      const opened = await openDatabase(embeddedIn(join(folder, "data"), port), folder);
      const url = `postgres://raphie:raphie@127.0.0.1:${port}/raphie`;
      expect(await tableNamesIn(url)).toContain("pipeline_runs");
      await opened.close();
      await expect(runQuery(url, "select 1")).rejects.toThrow();
    },
  );
});
