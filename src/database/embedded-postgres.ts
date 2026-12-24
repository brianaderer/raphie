import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { keepingTheFirstFailure } from "../failures/first-failure.ts";
import { DatabaseStartUpError } from "./start-up-error.ts";

/**
 * The tool's own Postgres, run from the binaries the `embedded-postgres` package installs
 * (plans/09-database.md). A stand-in until the tool is given a managed Postgres in production.
 * The server is a child of the process that starts it, and is stopped by that process.
 */

export interface EmbeddedDatabaseOptions {
  /** Where the server keeps its data. Made on first start; kept from one start to the next. */
  directory: string;
  port: number;
  /** Where everything the server prints is appended. */
  logFile: string;
  /** How long the server may take, once started, to accept connections. */
  readyWithinMs?: number;
}

export interface RunningDatabase {
  url: string;
  /** Stops the server if this bring-up started it; leaves it running if it found it running. */
  stop(): Promise<void>;
}

/** Postgres could not be started. The message says what it said, where its log is, and what to check. */
export class DatabaseStartError extends DatabaseStartUpError {
  constructor(options: EmbeddedDatabaseOptions, whatPostgresSaid: string) {
    super(
      [
        `The database could not be started: ${whatPostgresSaid.trim() || "Postgres gave no reason."}`,
        `Its log: ${options.logFile}`,
        `Check that DATABASE_DIRECTORY (${options.directory}) is a folder that can be written.`,
        `Check that DATABASE_PORT (${options.port}) is a port nothing else is using.`,
        "Or set DATABASE_URL to a Postgres run elsewhere. If Postgres is missing, run npm ci.",
      ].join("\n"),
    );
    this.name = "DatabaseStartError";
  }
}

/** Postgres started, and was not accepting connections by the end of the wait. It was stopped. */
export class DatabaseNotReadyError extends DatabaseStartUpError {
  constructor(options: EmbeddedDatabaseOptions, waitedMs: number) {
    super(
      [
        `The database started but was not ready within ${waitedMs} ms, so it was stopped.`,
        `Its log: ${options.logFile}`,
      ].join("\n"),
    );
    this.name = "DatabaseNotReadyError";
  }
}

// The server only accepts connections from this machine, and the name and password are this
// local stand-in's own: no secret of anyone's.
const LOCAL_HOST = "127.0.0.1";
const ROLE = "raphie";
const PASSWORD = "raphie";
const DATABASE_NAME = "raphie";
const SERVER_SETTINGS = ["-c", `listen_addresses=${LOCAL_HOST}`, "-c", "unix_socket_directories="];
const LINES_KEPT_FOR_THE_ERROR = 5;
// Postgres is usually ready in about a second; a first start on a slow disk can take far longer.
const READY_WITHIN_MS = 60_000;
const OUT_OF_TIME = Symbol("out of time");
const SPAWN_CHECK_EVERY_MS = 1;

export async function bringUpEmbeddedDatabase(
  options: EmbeddedDatabaseOptions,
): Promise<RunningDatabase> {
  const url = urlOf(options.port);
  if (isServerRunningIn(options.directory)) return foundRunning(url);
  const server = new EmbeddedServer(options);
  try {
    await server.start();
  } catch (error) {
    // Another process may have started it a moment before this one tried.
    if (isServerRunningIn(options.directory)) return foundRunning(url);
    throw error;
  }
  await createDatabaseOrStop(server, options);
  return { url, stop: () => server.stop() };
}

/** A server that started and cannot be given its database is of no use, so it is not left running. */
async function createDatabaseOrStop(
  server: EmbeddedServer,
  options: EmbeddedDatabaseOptions,
): Promise<void> {
  try {
    await createDatabaseIfMissing(options.port);
  } catch (error) {
    const whatWasSaid = error instanceof Error ? error.message : String(error);
    const startFailure = new DatabaseStartError(options, whatWasSaid);
    await keepingTheFirstFailure(startFailure, () => server.stop());
    throw startFailure;
  }
}

function urlOf(port: number, databaseName = DATABASE_NAME): string {
  return `postgres://${ROLE}:${PASSWORD}@${LOCAL_HOST}:${port}/${databaseName}`;
}

function foundRunning(url: string): RunningDatabase {
  return { url, stop: async () => undefined };
}

/** Postgres writes its process id first in this file while it runs, and removes it when it stops. */
function isServerRunningIn(directory: string): boolean {
  const lockFile = join(directory, "postmaster.pid");
  if (!existsSync(lockFile)) return false;
  const processId = Number(readFileSync(lockFile, "utf8").split("\n")[0]);
  return Number.isInteger(processId) && isProcessAlive(processId);
}

function isProcessAlive(processId: number): boolean {
  try {
    process.kill(processId, 0);
    return true;
  } catch (error) {
    // EPERM: it is alive and belongs to someone else.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

async function createDatabaseIfMissing(port: number): Promise<void> {
  const client = new pg.Client({ connectionString: urlOf(port, "postgres") });
  await client.connect();
  try {
    const found = await client.query("select 1 from pg_database where datname = $1", [
      DATABASE_NAME,
    ]);
    if (found.rowCount === 0) await client.query(`create database ${DATABASE_NAME}`);
  } finally {
    await client.end();
  }
}

/** The package's server, with its output sent to the log file and kept for an error. */
class EmbeddedServer {
  private server: EmbeddedPostgres | undefined;
  private spawnedOrFailed: Promise<void> = Promise.resolve();
  private outputRead: Promise<void> = Promise.resolve();
  private readonly lastLines: string[] = [];

  constructor(private readonly options: EmbeddedDatabaseOptions) {}

  async start(): Promise<void> {
    mkdirSync(dirname(resolve(this.options.logFile)), { recursive: true });
    const ready = await this.startedServer().catch((error: unknown) => {
      throw new DatabaseStartError(this.options, this.whatWasSaid(error));
    });
    if (ready === OUT_OF_TIME) await this.stopForBeingLate();
  }

  /** Resolves once the server has exited and the last of what it printed is in the log. */
  async stop(): Promise<void> {
    // The package stops nothing when asked before it has spawned its process, and the process
    // it spawns a moment later would then run on with no one left to stop it.
    await this.spawnedOrFailed;
    await this.server?.stop();
    await this.outputRead;
  }

  private async startedServer(): Promise<"ready" | typeof OUT_OF_TIME> {
    const server = await this.created();
    if (!this.isInitialised()) await server.initialise();
    const started = server.start();
    this.spawnedOrFailed = whenSpawnedOrFailed(server, started);
    this.outputRead = this.spawnedOrFailed.then(() => whenOutputIsRead(server));
    return withinWait(
      started.then(() => "ready" as const),
      this.readyWithinMs(),
    );
  }

  private async stopForBeingLate(): Promise<never> {
    await this.stop();
    throw new DatabaseNotReadyError(this.options, this.readyWithinMs());
  }

  private readyWithinMs(): number {
    return this.options.readyWithinMs ?? READY_WITHIN_MS;
  }

  private async created(): Promise<EmbeddedPostgres> {
    // Loaded here, not at the top: the package looks for this machine's binaries as it loads,
    // and a missing one must become this module's error, not a crash on import.
    const { default: EmbeddedPostgresServer } = await import("embedded-postgres");
    this.server = new EmbeddedPostgresServer({
      databaseDir: resolve(this.options.directory),
      port: this.options.port,
      user: ROLE,
      password: PASSWORD,
      authMethod: "scram-sha-256",
      persistent: true,
      postgresFlags: SERVER_SETTINGS,
      onLog: (message) => this.keep(String(message)),
      onError: (message) => this.keep(String(message)),
    });
    return this.server;
  }

  private isInitialised(): boolean {
    return existsSync(join(this.options.directory, "PG_VERSION"));
  }

  private keep(message: string): void {
    appendFileSync(this.options.logFile, message.endsWith("\n") ? message : `${message}\n`);
    this.lastLines.push(...message.split("\n").filter((line) => line.trim() !== ""));
    this.lastLines.splice(0, Math.max(0, this.lastLines.length - LINES_KEPT_FOR_THE_ERROR));
  }

  // Setting up the folder fails with initdb's own words. Starting the server fails with nothing,
  // when the server exits, so then the last lines it printed are the reason.
  private whatWasSaid(error: unknown): string {
    if (error instanceof Error && error.message !== "") return error.message;
    return this.lastLines.join("\n");
  }
}

/**
 * The package keeps its server's process to itself and says it has stopped on the process's
 * exit, which Node may report before the last of its output has been read. A line read after
 * that would reach the log after its caller had moved on, so the process is reached here, in
 * this one place, for the event that comes once its output has closed.
 */
async function whenOutputIsRead(server: EmbeddedPostgres): Promise<void> {
  // Nothing spawned (the start failed before it could) means there is no output to wait for.
  const output = [processOf(server)?.stdout, processOf(server)?.stderr];
  await Promise.all(
    output.map((stream) => (stream && !stream.closed ? once(stream, "close") : null)),
  );
}

function processOf(server: EmbeddedPostgres): ChildProcess | undefined {
  return (server as unknown as { process?: ChildProcess }).process;
}

/**
 * The package spawns the process once it has found its binaries, some moments after start().
 * Resolves when it has, or when the start failed before it could.
 */
async function whenSpawnedOrFailed(
  server: EmbeddedPostgres,
  started: Promise<void>,
): Promise<void> {
  let hasFailed = false;
  started.catch(() => {
    hasFailed = true;
  });
  while (processOf(server) === undefined && !hasFailed) {
    await new Promise((resolveCheck) => setTimeout(resolveCheck, SPAWN_CHECK_EVERY_MS));
  }
}

/** The work's result, or OUT_OF_TIME if the wait ran out first. */
async function withinWait<Result>(
  work: Promise<Result>,
  waitMs: number,
): Promise<Result | typeof OUT_OF_TIME> {
  // Work abandoned at the end of the wait may still fail later; that failure has already been
  // reported as the wait running out, so it is not raised a second time.
  work.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;
  const outOfTime = new Promise<typeof OUT_OF_TIME>((resolveWait) => {
    timer = setTimeout(() => resolveWait(OUT_OF_TIME), waitMs);
  });
  try {
    return await Promise.race([work, outOfTime]);
  } finally {
    clearTimeout(timer);
  }
}
