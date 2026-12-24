import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";
import { DatabaseStartUpError } from "./start-up-error.ts";

/** The connection pool, for a package that needs one of its own kind (the checkpointer's saver). */
export type DatabasePool = pg.Pool;

/** The database could not be reached at its address. */
export class DatabaseUnreachableError extends DatabaseStartUpError {
  constructor(url: string, cause: unknown) {
    super(
      `The database at ${whereItIs(url)} could not be reached: ${String(cause)}. ` +
        "Check that it is running, or leave DATABASE_URL unset to use the tool's own.",
      { cause },
    );
    this.name = "DatabaseUnreachableError";
  }
}

// The driver would close a connection unused for 10 seconds, and a program that forgot to close
// its database would then end late, with nothing to show for the mistake. Kept, such a program
// never ends, which a test's limit catches. The cost: an unused connection is held until close.
const KEPT_UNTIL_CLOSED = 0;

/** Told of a connection the server ended while it waited unused in the pool. */
export type ConnectionLostListener = (error: Error) => void;

/** One pool of connections to the tool's database, shared by everything that uses it. */
export class Database {
  private constructor(
    readonly pool: DatabasePool,
    /** The typed query builder over the data model, for the modules in src/database/. */
    readonly orm: NodePgDatabase<typeof schema>,
  ) {}

  /**
   * Connects, and proves the connection with one query before anything relies on it.
   *
   * The pool drops a connection it loses while unused and opens another for the next query,
   * so the loss is reported and not raised. Unheard, the pool would raise it as an error
   * nothing catches, and the program would die mid-run.
   */
  static async connect(url: string, onConnectionLost: ConnectionLostListener): Promise<Database> {
    const pool = new pg.Pool({ connectionString: url, idleTimeoutMillis: KEPT_UNTIL_CLOSED });
    pool.on("error", onConnectionLost);
    try {
      await pool.query("select 1");
    } catch (error) {
      await pool.end();
      throw new DatabaseUnreachableError(url, error);
    }
    return new Database(pool, drizzle(pool, { schema }));
  }

  /** Resolves once every connection has closed, so the server can be stopped straight after. */
  async close(): Promise<void> {
    const everyConnectionClosed = this.whenEveryConnectionHasClosed();
    await this.pool.end();
    await everyConnectionClosed;
  }

  // The pool's own end() resolves once it has asked each connection to close, before they have.
  private whenEveryConnectionHasClosed(): Promise<void> {
    let stillOpen = this.pool.totalCount;
    if (stillOpen === 0) return Promise.resolve();
    return new Promise((resolve) => {
      this.pool.on("remove", () => {
        stillOpen -= 1;
        if (stillOpen === 0) resolve();
      });
    });
  }
}

/** The host, port and database of an address, without the name and password in it. */
function whereItIs(url: string): string {
  const parsed = new URL(url);
  return `${parsed.host}${parsed.pathname}`;
}
