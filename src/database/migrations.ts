import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type MigrationMeta, readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { PgDialect, type PgSession } from "drizzle-orm/pg-core";
import type { Database } from "./database.ts";
import { DatabaseStartUpError } from "./start-up-error.ts";

/** The SQL files drizzle-kit writes from src/database/schema.ts, kept with the code. */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../migrations", import.meta.url));

/** One migration failed. It was rolled back; those before it stay applied, none after it ran. */
export class MigrationFailedError extends DatabaseStartUpError {
  constructor(tag: string, cause: unknown) {
    super(`The database migration ${tag} failed, and nothing after it was applied: ${cause}`, {
      cause,
    });
    this.name = "MigrationFailedError";
  }
}

/**
 * Applies the migrations not yet applied, in order, each in a transaction of its own, and
 * records each in drizzle's own table. drizzle's `migrate` would apply them all in one
 * transaction and not say which one failed, so they are handed to it one at a time.
 */
export async function applyMigrations(
  database: Database,
  folder: string = MIGRATIONS_FOLDER,
): Promise<void> {
  const config = { migrationsFolder: folder };
  const migrator = {
    dialect: new PgDialect(),
    // drizzle's own `migrate` hands the dialect this same session. Its types do not line up for a
    // caller outside the package, though the object is the one the dialect expects.
    session: drizzle(database.pool)._.session as unknown as PgSession,
  };
  const tags = tagsOf(folder);
  const migrations = readMigrationFiles(config);
  for (const [index, migration] of migrations.entries()) {
    await applyOne(migrator, migration, config).catch((error: unknown) => {
      throw new MigrationFailedError(tags[index] ?? `number ${index}`, error);
    });
  }
}

function applyOne(
  migrator: { dialect: PgDialect; session: PgSession },
  migration: MigrationMeta,
  config: { migrationsFolder: string },
): Promise<void> {
  // drizzle skips a migration it has already recorded, so handing it each one is safe to repeat.
  return migrator.dialect.migrate([migration], migrator.session, config);
}

/** The names drizzle-kit gave the migrations, in the order readMigrationFiles returns them. */
function tagsOf(folder: string): string[] {
  const journal = JSON.parse(readFileSync(join(folder, "meta", "_journal.json"), "utf8"));
  return journal.entries.map((entry: { tag: string }) => entry.tag);
}
