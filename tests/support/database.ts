import { randomUUID } from "node:crypto";
import pg from "pg";
import { inject } from "vitest";

/** A new, empty database in the tests' Postgres, for one test file or one test. */
export async function createTestDatabase(): Promise<string> {
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  await runQuery(inject("postgresUrl"), `create database ${name}`);
  const url = new URL(inject("postgresUrl"));
  url.pathname = `/${name}`;
  return url.toString();
}

/** For a test in which no connection should be lost: losing one fails the run. */
export function failOnConnectionLost(error: Error): never {
  throw error;
}

/**
 * The rows a query returns, read straight from Postgres and not through the code under test,
 * so a test sees what was really written.
 */
export async function runQuery(
  url: string,
  text: string,
  values: unknown[] = [],
): Promise<Record<string, unknown>[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(text, values)).rows;
  } finally {
    await client.end();
  }
}

export async function tableNamesIn(url: string, schema = "public"): Promise<string[]> {
  const rows = await runQuery(
    url,
    "select table_name from information_schema.tables where table_schema = $1 order by 1",
    [schema],
  );
  return rows.map((row) => String(row.table_name));
}
