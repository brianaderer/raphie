import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  bringUpEmbeddedDatabase,
  DatabaseNotReadyError,
  DatabaseStartError,
  type RunningDatabase,
} from "../../src/database/embedded-postgres.ts";
import { freePort } from "../support/free-port.ts";

// Creating a Postgres folder and starting the server takes seconds, more on a busy machine.
const STARTS_POSTGRES = { timeout: 120_000 };
// Starting a process alone takes longer than this, so the wait always runs out first.
const NO_POSTGRES_IS_READY_THIS_FAST_MS = 1;
// Node's own number of worker threads, unless the environment sets another.
const NODES_WORKER_THREADS = Number(process.env.UV_THREADPOOL_SIZE ?? 4);
// The threads are let go when the start gives up, or after this. A start that waits for its
// process lets go only then; this only bounds how long such a start is held.
const RELEASE_THE_THREADS_AFTER_MS = 200;

let folder: string;
let port: number;
let running: RunningDatabase[];

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "raphie-start-database-"));
  port = await freePort();
  running = [];
});

afterEach(async () => {
  for (const each of running.reverse()) await each.stop();
  rmSync(folder, { recursive: true, force: true });
});

function optionsIn(directory: string) {
  return { directory, port, logFile: join(folder, "database.log") };
}

async function bringUp(directory = join(folder, "data")): Promise<RunningDatabase> {
  const database = await bringUpEmbeddedDatabase(optionsIn(directory));
  running.push(database);
  return database;
}

async function answersAQuery(url: string): Promise<boolean> {
  const client = new pg.Client({ connectionString: url });
  try {
    await client.connect();
    const result = await client.query("select 1 as one");
    return result.rows[0]?.one === 1;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => undefined);
  }
}

describe("bringing up the embedded Postgres", () => {
  test(
    "from nothing, it makes the folder, starts, and answers a query",
    STARTS_POSTGRES,
    async () => {
      const database = await bringUp();
      expect(await answersAQuery(database.url)).toBe(true);
    },
  );

  test("its server stops when the process that started it stops it", STARTS_POSTGRES, async () => {
    const database = await bringUp();
    await database.stop();
    expect(await answersAQuery(database.url)).toBe(false);
  });

  test(
    "when it is already up, a second bring-up uses it and does not stop it",
    STARTS_POSTGRES,
    async () => {
      const first = await bringUp();
      const second = await bringUp();
      await second.stop();
      expect(second.url).toBe(first.url);
      expect(await answersAQuery(first.url)).toBe(true);
    },
  );

  test("keeps its data from one start to the next", STARTS_POSTGRES, async () => {
    const first = await bringUp();
    await runQuery(
      first.url,
      "create table kept (word text); insert into kept values ('still here')",
    );
    await first.stop();
    const second = await bringUp();
    expect(await runQuery(second.url, "select word from kept")).toEqual([{ word: "still here" }]);
  });

  test(
    "when the folder cannot be made, it says so, where its log is, and what to check",
    STARTS_POSTGRES,
    async () => {
      const aFile = join(folder, "a-file");
      writeFileSync(aFile, "not a folder");
      const failure = await bringUpEmbeddedDatabase(optionsIn(join(aFile, "data"))).catch(
        (error: unknown) => error,
      );
      expect(failure).toBeInstanceOf(DatabaseStartError);
      expect(String(failure)).toContain("Not a directory");
      expect(String(failure)).toContain(join(folder, "database.log"));
      expect(String(failure)).toContain("DATABASE_DIRECTORY");
    },
  );

  test(
    "when its port is taken, it says so and names the port's setting",
    STARTS_POSTGRES,
    async () => {
      const squatter = await listenOn(port);
      try {
        const failure = await bringUp().catch((error: unknown) => error);
        expect(failure).toBeInstanceOf(DatabaseStartError);
        expect(String(failure)).toContain("Address already in use");
        expect(String(failure)).toContain("DATABASE_PORT");
      } finally {
        await new Promise((resolve) => squatter.close(resolve));
      }
    },
  );

  test(
    "when it is not ready within the wait, it says so and where its log is, and leaves nothing running",
    STARTS_POSTGRES,
    async () => {
      const directory = join(folder, "data");
      await (await bringUp(directory)).stop();
      const failure = await bringUpEmbeddedDatabase({
        ...optionsIn(directory),
        readyWithinMs: NO_POSTGRES_IS_READY_THIS_FAST_MS,
      }).catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(DatabaseNotReadyError);
      expect(String(failure)).toContain(join(folder, "database.log"));
      expect(existsSync(join(directory, "postmaster.pid"))).toBe(false);
    },
  );

  test(
    "when it is not ready within the wait and has not yet spawned, it still leaves nothing running",
    STARTS_POSTGRES,
    async () => {
      const directory = join(folder, "data");
      await (await bringUp(directory)).stop();
      // Node's file work runs on a few worker threads; while they are all held, the package
      // cannot take the steps before it spawns Postgres, so the wait runs out first.
      const pool = holdNodesWorkerThreads(folder);
      const failing = bringUpEmbeddedDatabase({
        ...optionsIn(directory),
        readyWithinMs: NO_POSTGRES_IS_READY_THIS_FAST_MS,
      }).catch((error: unknown) => error);
      await Promise.race([failing, pool.heldFor(RELEASE_THE_THREADS_AFTER_MS)]);
      await pool.release();
      expect(await failing).toBeInstanceOf(DatabaseNotReadyError);
      // Had a Postgres been left starting, this start would find it, or lose the folder to it.
      await (await bringUp(directory)).stop();
      expect(existsSync(join(directory, "postmaster.pid"))).toBe(false);
    },
  );

  test("what Postgres prints goes to its log file", STARTS_POSTGRES, async () => {
    await bringUp();
    expect(readFileSync(join(folder, "database.log"), "utf8")).toContain(
      "ready to accept connections",
    );
  });
});

async function runQuery(url: string, text: string): Promise<unknown[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const results = await client.query(text);
    const last = Array.isArray(results) ? results.at(-1) : results;
    return last.rows;
  } finally {
    await client.end();
  }
}

/**
 * Holds every one of Node's worker threads on a read from a named pipe, which waits for a writer.
 * `release` writes to each pipe, so the reads end and the threads are free again.
 */
function holdNodesWorkerThreads(inFolder: string) {
  const pipes = Array.from({ length: NODES_WORKER_THREADS }, (_, index) =>
    join(inFolder, `held-${index}`),
  );
  for (const pipe of pipes) execFileSync("mkfifo", [pipe]);
  const reads = pipes.map((pipe) => readFile(pipe));
  return {
    heldFor: (ms: number) => new Promise((resolveLater) => setTimeout(resolveLater, ms)),
    async release() {
      // Written on this thread: a write through the worker threads would wait behind the reads.
      for (const pipe of pipes) writeFileSync(pipe, "go");
      await Promise.all(reads);
    },
  };
}

async function listenOn(portToTake: number): Promise<Server> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(portToTake, "127.0.0.1", resolve));
  return server;
}
