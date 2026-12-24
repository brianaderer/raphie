import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { createTestDatabase, runQuery } from "../support/database.ts";
import { TSX } from "../support/run-cli.ts";

const CONNECTIONS_AT_ONCE = 4;

const LEAVES_THE_DATABASE_OPEN = fileURLToPath(
  new URL("leave-the-database-open.ts", import.meta.url),
);
// The driver's own default: it closes a connection unused for this long, and a program with
// none left open ends.
const DRIVER_DROPS_UNUSED_AFTER_MS = 10_000;
const WELL_PAST_THE_DRIVERS_DROP_MS = DRIVER_DROPS_UNUSED_AFTER_MS + 2_000;
const STARTS_A_PROGRAM_AND_OUTWAITS_THE_DRIVER = { timeout: 60_000 };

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

describe("a database a program forgot to close", () => {
  // Were the unused connections dropped after a while, the program would end late and every
  // test of a command would still pass. Kept open, it outlives any test's limit and fails it.
  test(
    "keeps the program from ending, however long its connections go unused",
    STARTS_A_PROGRAM_AND_OUTWAITS_THE_DRIVER,
    async () => {
      const program = spawn(TSX, [LEAVES_THE_DATABASE_OPEN, url]);
      try {
        await whenItHasConnected(program);
        await pause(WELL_PAST_THE_DRIVERS_DROP_MS);
        expect(program.exitCode).toBeNull();
      } finally {
        program.kill();
      }
    },
  );
});

async function whenItHasConnected(program: ChildProcess): Promise<void> {
  await once(program.stdout ?? program, "data");
}

function pause(ms: number): Promise<void> {
  return new Promise((resolveLater) => setTimeout(resolveLater, ms));
}
