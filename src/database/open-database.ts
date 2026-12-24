import { join } from "node:path";
import type { DatabaseSettings } from "../config/config.ts";
import { Database } from "./database.ts";
import { bringUpEmbeddedDatabase, type RunningDatabase } from "./embedded-postgres.ts";
import { applyMigrations } from "./migrations.ts";

/** A database that is up, reachable and up to date, and how to let go of it. */
export interface OpenDatabase {
  database: Database;
  /** Closes the connections, then stops the tool's own Postgres if this process started it. */
  close(): Promise<void>;
}

const EMBEDDED_LOG_FILE = "database.log";

/**
 * The start-up hook (plans/09-database.md): brings the database up, or reaches the one named
 * by DATABASE_URL, and applies the migrations not yet applied. Each way this can fail raises
 * an error that says what went wrong and what to do; nothing is left running when it does.
 */
export async function openDatabase(
  settings: DatabaseSettings,
  logDirectory: string,
): Promise<OpenDatabase> {
  const running = await bringUp(settings, logDirectory);
  try {
    const database = await connectedAndUpToDate(running.url);
    return {
      database,
      close: async () => {
        await database.close();
        await running.stop();
      },
    };
  } catch (error) {
    await running.stop();
    throw error;
  }
}

function bringUp(settings: DatabaseSettings, logDirectory: string): Promise<RunningDatabase> {
  if (settings.url !== undefined) return Promise.resolve(runElsewhere(settings.url));
  return bringUpEmbeddedDatabase({
    ...settings.embedded,
    logFile: join(logDirectory, EMBEDDED_LOG_FILE),
  });
}

/** A Postgres the tool did not start, and so does not stop. */
function runElsewhere(url: string): RunningDatabase {
  return { url, stop: async () => undefined };
}

function reportConnectionLost(error: Error): void {
  console.error(
    `A connection to the database was lost while unused (${error.message}). The next query opens a new one.`,
  );
}

async function connectedAndUpToDate(url: string): Promise<Database> {
  const database = await Database.connect(url, reportConnectionLost);
  try {
    await applyMigrations(database);
    return database;
  } catch (error) {
    await database.close();
    throw error;
  }
}
