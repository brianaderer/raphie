import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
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
// How often a stop looks for a process the package is still about to spawn.
const SPAWN_CHECK_EVERY_MS = 5;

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
  await createDatabaseIfMissing(options.port);
  return { url, stop: () => server.stop() };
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
  private starting: Promise<void> = Promise.resolve();
  private readonly lastLines: string[] = [];

  constructor(private readonly options: EmbeddedDatabaseOptions) {}

  async start(): Promise<void> {
    mkdirSync(dirname(resolve(this.options.logFile)), { recursive: true });
    const ready = await this.startedServer().catch((error: unknown) => {
      throw new DatabaseStartError(this.options, this.whatWasSaid(error));
    });
    if (ready === OUT_OF_TIME) await this.stopForBeingLate();
  }

  /**
   * Resolves once the server has exited and the last of what it printed is in the log. A start
   * still under way is first let reach the point where its process exists, or fail, so that a
   * process spawned late is stopped too.
   */
  async stop(): Promise<void> {
    if (this.server === undefined) return;
    await untilSpawnedOrEnded(this.server, this.starting);
    const spawned = processOf(this.server);
    if (spawned === undefined || hasExited(spawned)) return;
    await this.server.stop();
    await outputClosed(spawned);
  }

  private async startedServer(): Promise<"ready" | typeof OUT_OF_TIME> {
    const server = await this.created();
    if (!this.isInitialised()) await server.initialise();
    this.starting = server.start();
    return withinWait(
      this.starting.then(() => "ready" as const),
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
 * The package keeps its server's process to itself, so it is reached here, in these functions
 * alone. It is needed twice: the package spawns it a moment after start() is called, after steps
 * of its own, and says it has stopped on the process's exit, which Node may report before the
 * last of its output has been read.
 */
function processOf(server: EmbeddedPostgres): ChildProcess | undefined {
  return (server as unknown as { process?: ChildProcess }).process;
}

/** Until the package has spawned its process, or its start has ended without one. */
async function untilSpawnedOrEnded(server: EmbeddedPostgres, starting: Promise<void>) {
  let hasEnded = false;
  const ended = starting.then(
    () => undefined,
    () => undefined,
  );
  ended.then(() => {
    hasEnded = true;
  });
  while (processOf(server) === undefined && !hasEnded) {
    await Promise.race([ended, new Promise((later) => setTimeout(later, SPAWN_CHECK_EVERY_MS))]);
  }
}

function hasExited(spawned: ChildProcess): boolean {
  return spawned.exitCode !== null || spawned.signalCode !== null;
}

/** Once everything the process printed has been read, and so is in the log. */
async function outputClosed(spawned: ChildProcess): Promise<void> {
  const output = [spawned.stdout, spawned.stderr];
  await Promise.all(
    output.map((stream) => (stream && !stream.closed ? once(stream, "close") : null)),
  );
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
