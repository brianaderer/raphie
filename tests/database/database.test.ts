import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { createTestDatabase } from "../support/database.ts";

const CONNECTIONS_AT_ONCE = 4;

let database: Database;

beforeEach(async () => {
  database = await Database.connect(await createTestDatabase());
});

afterEach(async () => {
  if (!database.pool.ended) await database.close();
});

describe("closing the database", () => {
  // The server may be stopped straight after: a connection still closing would then be cut off
  // by it, and the pool would raise that as an error with no one to hear it.
  test("finishes only once every connection it holds has closed", async () => {
    const sleepers = Array.from({ length: CONNECTIONS_AT_ONCE }, () =>
      database.pool.query("select pg_sleep(0.05)"),
    );
    await Promise.all(sleepers);
    let closed = 0;
    database.pool.on("remove", () => {
      closed += 1;
    });
    const held = database.pool.totalCount;
    await database.close();
    expect(held).toBe(CONNECTIONS_AT_ONCE);
    expect(closed).toBe(held);
  });
});
