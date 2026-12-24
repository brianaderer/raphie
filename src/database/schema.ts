import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

/**
 * The data model, declared once (plans/09-database.md). drizzle-kit writes the migrations in
 * migrations/ from this declaration: `npm run database:migration` after a change here.
 * The checkpointer's tables are not here; its own package makes them (plans/11-checkpointer.md).
 */

export const runStatus = pgEnum("run_status", ["started", "succeeded", "failed"]);
export const emailTone = pgEnum("email_tone", ["direct", "warm"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
/** A moment, kept to the millisecond, as JavaScript's own clock gives it. */
const momentInUtc = (name: string) => timestamp(name, { withTimezone: true, precision: 3 });

/** One row per run of the model pipeline, keyed by the run's idempotency key. */
export const pipelineRuns = pgTable("pipeline_runs", {
  runKey: text("run_key").primaryKey(),
  /**
   * The name of the graph that runs it, so a resume and a reader open the run with its own
   * graph. Runs recorded before this column are named by their migration, from their input.
   */
  graph: text("graph").notNull().default("hello"),
  status: runStatus("status").notNull(),
  input: jsonb("input").notNull(),
  /** When the run started, and when it last ended: UTC, to the millisecond, from the program's clock. */
  startedAt: momentInUtc("started_at").notNull(),
  finishedAt: momentInUtc("finished_at"),
  failure: text("failure"),
});

/** One row per attempt on an outside service, whole, under the run and the step that made it. */
export const apiResponses = pgTable(
  "api_responses",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    runKey: text("run_key")
      .notNull()
      .references(() => pipelineRuns.runKey),
    step: text("step").notNull(),
    service: text("service").notNull(),
    requestKey: text("request_key").notNull(),
    attempt: integer("attempt").notNull(),
    request: jsonb("request").notNull(),
    status: integer("status"),
    response: jsonb("response"),
    outcome: text("outcome").notNull(),
    durationMs: integer("duration_ms").notNull(),
    /** When the attempt was sent, and when it was answered or given up on: UTC, to the millisecond. */
    sentAt: momentInUtc("sent_at").notNull(),
    answeredAt: momentInUtc("answered_at").notNull(),
  },
  (table) => [unique("api_responses_request_key_attempt").on(table.requestKey, table.attempt)],
);

/**
 * One row per email the tool produced: the brief's four answers, the helper's hints and the body.
 * Every email is from Raphie and the brief's emails are a body only, so there is no sender and no
 * subject. Never updated: another attempt is another row.
 */
export const emails = pgTable("emails", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  runKey: text("run_key")
    .notNull()
    .references(() => pipelineRuns.runKey),
  recipientName: text("recipient_name").notNull(),
  companyName: text("company_name").notNull(),
  tone: emailTone("tone").notNull(),
  companyDescription: text("company_description").notNull(),
  /** The helper's answer as it was used. No email is written without one, so no new row holds null. */
  hints: jsonb("hints"),
  hintsUsed: boolean("hints_used").notNull(),
  /** The helper's confidence that decided whether the hints were used; null when its answer gave none. */
  hintsConfidence: doublePrecision("hints_confidence"),
  body: text("body").notNull(),
  wordCount: integer("word_count").notNull(),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  createdAt: createdAt(),
});
