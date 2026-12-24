import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import {
  applyMigrations,
  MIGRATIONS_FOLDER,
  MigrationFailedError,
} from "../../src/database/migrations.ts";
import {
  createTestDatabase,
  failOnConnectionLost,
  runQuery,
  tableNamesIn,
} from "../support/database.ts";

const PROJECT_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const DRIZZLE_KIT = join(PROJECT_ROOT, "node_modules", ".bin", "drizzle-kit");
const SCHEMA_FILE = join(PROJECT_ROOT, "src", "database", "schema.ts");
// drizzle-kit starts a compiler to read the declaration, which takes seconds.
const RUNS_DRIZZLE_KIT = { timeout: 60_000 };

let url: string;
let database: Database;
let scratch: string;

beforeEach(async () => {
  url = await createTestDatabase();
  database = await Database.connect(url, failOnConnectionLost);
  scratch = mkdtempSync(join(tmpdir(), "raphie-migrations-"));
});

afterEach(async () => {
  await database.close();
  rmSync(scratch, { recursive: true, force: true });
});

describe("the migrations", () => {
  test("bring a fresh database to every table of the data model", async () => {
    await applyMigrations(database);
    expect(await tableNamesIn(url)).toEqual(["api_responses", "emails", "pipeline_runs"]);
  });

  test("keep the times of a stored call to the millisecond, in UTC", async () => {
    await applyMigrations(database);
    const columns = await runQuery(
      url,
      `select column_name, data_type, datetime_precision from information_schema.columns
       where table_name = 'api_responses' and data_type like 'timestamp%' order by column_name`,
    );
    expect(columns).toEqual([
      { column_name: "answered_at", data_type: "timestamp with time zone", datetime_precision: 3 },
      { column_name: "sent_at", data_type: "timestamp with time zone", datetime_precision: 3 },
    ]);
  });

  test("give the emails table the brief's inputs and a body, with no sender and no subject", async () => {
    await applyMigrations(database);
    const columns = await runQuery(
      url,
      `select column_name from information_schema.columns
       where table_name = 'emails' order by ordinal_position`,
    );
    expect(columns.map((column) => column.column_name)).toEqual([
      "id",
      "run_key",
      "recipient_name",
      "company_name",
      "tone",
      "company_description",
      "hints",
      "hints_used",
      "hints_confidence",
      "body",
      "word_count",
      "provider",
      "model",
      "created_at",
    ]);
  });

  test("give each run the name of the graph that runs it, the hello graph's for the runs before", async () => {
    await applyMigrations(database);
    const [graph] = await runQuery(
      url,
      `select is_nullable, column_default from information_schema.columns
       where table_name = 'pipeline_runs' and column_name = 'graph'`,
    );
    expect(graph).toEqual({ is_nullable: "NO", column_default: "'hello'::text" });
  });

  test("begin with the three already released, the third dropping the subject alone", () => {
    expect(journalTagsIn(MIGRATIONS_FOLDER).slice(0, RELEASED_MIGRATIONS.length)).toEqual(
      RELEASED_MIGRATIONS,
    );
    const third = readFileSync(join(MIGRATIONS_FOLDER, `${RELEASED_MIGRATIONS[2]}.sql`), "utf8");
    expect(third).toBe('ALTER TABLE "emails" DROP COLUMN "subject";');
  });

  test("bring a database migrated through the released three forward: no sender, and each run named by its graph", async () => {
    await applyMigrations(database, releasedMigrationsOnly());
    await recordRunAsReleased("a-hello-run", { instructions: "Answer briefly.", input: "Hi." });
    await recordRunAsReleased("an-email-run", {
      tone: "direct",
      companyName: "Riverline Sportsbook",
      recipientName: "Jane Doe",
      companyDescription: "A sportsbook.",
    });
    await applyMigrations(database);
    const emailColumns = await columnNamesOf("emails");
    expect(emailColumns).not.toContain("sender_name");
    expect(emailColumns).not.toContain("subject");
    const runs = await runQuery(url, "select run_key, graph from pipeline_runs order by run_key");
    expect(runs).toEqual([
      { run_key: "a-hello-run", graph: "hello" },
      { run_key: "an-email-run", graph: "email" },
    ]);
  });

  test("applied twice, change nothing the second time", async () => {
    await applyMigrations(database);
    const appliedOnce = await appliedMigrations();
    await applyMigrations(database);
    expect(await appliedMigrations()).toEqual(appliedOnce);
  });

  test("stop at one that fails, name it, and apply nothing after it", async () => {
    const folder = migrationsWith([
      {
        tag: "0090_broken",
        sql: "create table made_by_the_broken_one (x int);\n--> statement-breakpoint\nselect * from no_such_table;",
      },
      { tag: "0091_after_the_broken_one", sql: "create table made_after_the_broken_one (x int);" },
    ]);
    const failure = await applyMigrations(database, folder).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(MigrationFailedError);
    expect(String(failure)).toContain("0090_broken");
    const tables = await tableNamesIn(url);
    expect(tables).toContain("pipeline_runs");
    expect(tables).not.toContain("made_by_the_broken_one");
    expect(tables).not.toContain("made_after_the_broken_one");
  });

  test("agree with the declaration in src/database/schema.ts", RUNS_DRIZZLE_KIT, () => {
    const copy = join(scratch, "migrations");
    cpSync(MIGRATIONS_FOLDER, copy, { recursive: true });
    const before = readdirSync(copy);
    // drizzle-kit mangles an absolute --out and then exits 0, so it is run beside the copy, and
    // its own line saying nothing changed is required as well as no new file.
    const generated = spawnSync(
      DRIZZLE_KIT,
      ["generate", "--dialect=postgresql", `--schema=${SCHEMA_FILE}`, "--out=migrations"],
      { cwd: scratch, encoding: "utf8" },
    );
    expect(generated.stdout + generated.stderr).toContain("No schema changes");
    expect(readdirSync(copy)).toEqual(before);
  });
});

/** The migrations on `main` before this line: kept byte for byte, since databases have run them. */
const RELEASED_MIGRATIONS = [
  "0000_runs_responses_and_emails",
  "0001_run_times_to_the_millisecond",
  "0002_emails_without_a_subject",
];

function journalTagsIn(folder: string): string[] {
  const journal = JSON.parse(readFileSync(join(folder, "meta", "_journal.json"), "utf8"));
  return journal.entries.map((entry: { tag: string }) => entry.tag);
}

/** A copy of the project's migrations cut back to the released ones, as a database that ran them saw. */
function releasedMigrationsOnly(): string {
  const folder = join(scratch, "released");
  cpSync(MIGRATIONS_FOLDER, folder, { recursive: true });
  const journalFile = join(folder, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalFile, "utf8"));
  journal.entries = journal.entries.slice(0, RELEASED_MIGRATIONS.length);
  writeFileSync(journalFile, JSON.stringify(journal));
  return folder;
}

/** A run as the released program recorded it, before runs named their graph. */
async function recordRunAsReleased(runKey: string, input: object): Promise<void> {
  await runQuery(
    url,
    "insert into pipeline_runs (run_key, status, input, started_at) values ($1, 'succeeded', $2, now())",
    [runKey, JSON.stringify(input)],
  );
}

async function columnNamesOf(table: string): Promise<string[]> {
  const columns = await runQuery(
    url,
    "select column_name from information_schema.columns where table_name = $1",
    [table],
  );
  return columns.map((column) => String(column.column_name));
}

async function appliedMigrations() {
  return runQuery(url, "select id, hash, created_at from drizzle.__drizzle_migrations order by id");
}

/** A copy of the project's migrations with more after them, each with its entry in the journal. */
function migrationsWith(more: { tag: string; sql: string }[]): string {
  const folder = join(scratch, "migrations");
  cpSync(MIGRATIONS_FOLDER, folder, { recursive: true });
  const journalFile = join(folder, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalFile, "utf8"));
  const lastWhen = journal.entries.at(-1).when;
  more.forEach(({ tag, sql }, index) => {
    writeFileSync(join(folder, `${tag}.sql`), sql);
    const entry = { idx: journal.entries.length, version: "7", when: lastWhen + index + 1, tag };
    journal.entries.push({ ...entry, breakpoints: true });
  });
  writeFileSync(journalFile, JSON.stringify(journal));
  return folder;
}
