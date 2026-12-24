import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  bringUpEmbeddedDatabase,
  DatabaseNotReadyError,
  DatabaseStartError,
  type RunningDatabase,
} from "../../src/database/embedded-postgres.ts";
import { failureOf } from "../support/failure-of.ts";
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
// Far longer than the wait for readiness, so the stop is always asked for before the process exists.
const PROCESS_SPAWNED_AFTER_MS = 200;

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
    "when its database cannot be made once it has started, it is stopped and the failure is a start failure",
    STARTS_POSTGRES,
    async () => {
      const directory = join(folder, "data");
      const first = await bringUp(directory);
      await runQuery(first.url, "alter role raphie password 'not the one the tool uses'");
      await first.stop();
      try {
        const failure = await bringUpEmbeddedDatabase(optionsIn(directory)).catch(
          (error: unknown) => error,
        );
        expect(failure).toBeInstanceOf(DatabaseStartError);
        expect(String(failure)).toContain("password authentication failed");
        expect(existsSync(join(directory, "postmaster.pid"))).toBe(false);
      } finally {
        await stopPostgresLeftIn(directory);
      }
    },
  );

  test(
    "when its database cannot be made and stopping it fails too, the failure says both, the first first",
    STARTS_POSTGRES,
    async () => {
      const directory = join(folder, "data");
      const first = await bringUp(directory);
      await runQuery(first.url, "alter role raphie password 'not the one the tool uses'");
      await first.stop();
      const stop = vi.spyOn(EmbeddedPostgres.prototype, "stop");
      stop.mockRejectedValueOnce(new Error("the stop failed"));
      try {
        const failure = await failureOf(bringUpEmbeddedDatabase(optionsIn(directory)));
        expect(String(failure)).toMatch(/password authentication failed.*the stop failed/s);
        expect((failure as AggregateError).errors[0]).toBeInstanceOf(DatabaseStartError);
      } finally {
        stop.mockRestore();
        await stopPostgresLeftIn(directory);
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

  test(
    "when it is stopped before its process exists, nothing is left running",
    STARTS_POSTGRES,
    async () => {
      const directory = join(folder, "data");
      await (await bringUp(directory)).stop();
      const late = startingItsProcessLate();
      try {
        const failing = bringUpEmbeddedDatabase({
          ...optionsIn(directory),
          readyWithinMs: NO_POSTGRES_IS_READY_THIS_FAST_MS,
        }).catch((error: unknown) => error);
        await late.startHasEnded;
        expect(existsSync(join(directory, "postmaster.pid"))).toBe(false);
        expect(await failing).toBeInstanceOf(DatabaseNotReadyError);
      } finally {
        await late.stopWhatStarted();
      }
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
 * Makes the package spawn Postgres only after a pause, so a stop asked for meanwhile finds no
 * process. `startHasEnded` resolves once the late start is over: Postgres is ready, or has exited.
 */
function startingItsProcessLate() {
  const startNow = EmbeddedPostgres.prototype.start;
  const started: EmbeddedPostgres[] = [];
  let tellStartHasEnded: () => void;
  const startHasEnded = new Promise<void>((resolveEnded) => {
    tellStartHasEnded = resolveEnded;
  });
  const spy = vi.spyOn(EmbeddedPostgres.prototype, "start");
  spy.mockImplementation(async function startLate(this: EmbeddedPostgres) {
    started.push(this);
    await new Promise((resolveLater) => setTimeout(resolveLater, PROCESS_SPAWNED_AFTER_MS));
    await startNow.call(this).finally(tellStartHasEnded);
  });
  return {
    startHasEnded,
    async stopWhatStarted() {
      spy.mockRestore();
      for (const server of started) await server.stop();
    },
  };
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

/** Only a failing run leaves one: the server is asked to stop, and waited for, so the folder can go. */
async function stopPostgresLeftIn(directory: string): Promise<void> {
  const lockFile = join(directory, "postmaster.pid");
  if (!existsSync(lockFile)) return;
  process.kill(Number(readFileSync(lockFile, "utf8").split("\n")[0]), "SIGINT");
  await expect.poll(() => existsSync(lockFile), { timeout: 10_000 }).toBe(false);
}

async function listenOn(portToTake: number): Promise<Server> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(portToTake, "127.0.0.1", resolve));
  return server;
}
