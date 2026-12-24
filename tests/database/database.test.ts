import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { createTestDatabase, runQuery } from "../support/database.ts";

const CONNECTIONS_AT_ONCE = 4;

const END_EVERY_OTHER_CONNECTION =
  "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid()";

let url: string;
let database: Database;
let connectionsLost: Error[];

beforeEach(async () => {
  url = await createTestDatabase();
  connectionsLost = [];
  database = await Database.connect(url, (error) => connectionsLost.push(error));
});

afterEach(async () => {
  if (!database.pool.ended) await database.close();
});

describe("a connection the server ends while it waits unused", () => {
  // Another run of the tool may stop the Postgres they share. With no one listening, the pool
  // raises the loss as an error nothing catches, and the program dies mid-run.
  test("is reported, and the next query is answered on a new connection", async () => {
    await database.pool.query("select 1");
    await runQuery(url, END_EVERY_OTHER_CONNECTION);
    await expect.poll(() => connectionsLost.length).toBe(1);
    expect((await database.pool.query("select 1 as answer")).rows).toEqual([{ answer: 1 }]);
  });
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
