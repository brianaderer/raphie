import { desc, eq } from "drizzle-orm";
import type { Database } from "./database.ts";
import { RunNotFoundError } from "./recorder.ts";
import { emails, pipelineRuns } from "./schema.ts";

/**
 * What the email viewer reads (plans/13-email-viewer.md): the prompts the tool was given, and
 * what each run made of its prompt. Reading only; nothing here writes a row.
 */

/** A run's state as a person reads it: a run still marked started has not finished. */
export type PromptState = "unfinished" | "succeeded" | "failed";

/** One prompt the tool was given, under the key of the run that took it. */
export interface RecordedPrompt {
  runKey: string;
  /** The name of the graph that ran it. */
  graph: string;
  /** When the run started: UTC, to the millisecond. */
  askedAt: Date;
  state: PromptState;
  /** What the run was asked, as it was recorded. */
  input: unknown;
}

/** The email a run wrote, with the brief's four answers it was written from. */
export interface WrittenEmail {
  kind: "email";
  body: string;
  recipientName: string;
  companyName: string;
  tone: string;
  companyDescription: string;
}

/** What became of a run: its email, its error, or that it has not ended or wrote no email. */
export type RunOutcome =
  | WrittenEmail
  | { kind: "no email" }
  | { kind: "failed"; failure: string }
  | { kind: "unfinished" };

export interface RunResult {
  prompt: RecordedPrompt;
  outcome: RunOutcome;
}

// A run is marked failed with its reason, so this stands only for a row written some other way.
const NO_REASON_RECORDED = "no reason was recorded";

const STATE_OF_STATUS = {
  started: "unfinished",
  succeeded: "succeeded",
  failed: "failed",
} as const satisfies Record<(typeof pipelineRuns.$inferSelect)["status"], PromptState>;

/** Every recorded prompt, newest first. */
export async function recordedPrompts(database: Database): Promise<RecordedPrompt[]> {
  const runs = await database.orm
    .select()
    .from(pipelineRuns)
    .orderBy(desc(pipelineRuns.startedAt), desc(pipelineRuns.runKey));
  return runs.map(promptOf);
}

/** The run's prompt and what became of it. A key no run has raises RunNotFoundError. */
export async function resultOf(database: Database, runKey: string): Promise<RunResult> {
  const [run] = await database.orm
    .select()
    .from(pipelineRuns)
    .where(eq(pipelineRuns.runKey, runKey));
  if (!run) throw new RunNotFoundError(runKey);
  const prompt = promptOf(run);
  return { prompt, outcome: await outcomeOf(database, prompt, run.failure) };
}

async function outcomeOf(
  database: Database,
  prompt: RecordedPrompt,
  failure: string | null,
): Promise<RunOutcome> {
  if (prompt.state === "unfinished") return { kind: "unfinished" };
  if (prompt.state === "failed") return { kind: "failed", failure: failure ?? NO_REASON_RECORDED };
  return (await lastEmailOf(database, prompt.runKey)) ?? { kind: "no email" };
}

/** A run resumed or run again may write another email; the one written last is its result. */
async function lastEmailOf(database: Database, runKey: string): Promise<WrittenEmail | undefined> {
  const [email] = await database.orm
    .select()
    .from(emails)
    .where(eq(emails.runKey, runKey))
    .orderBy(desc(emails.id))
    .limit(1);
  if (!email) return undefined;
  const { body, recipientName, companyName, tone, companyDescription } = email;
  return { kind: "email", body, recipientName, companyName, tone, companyDescription };
}

function promptOf(run: typeof pipelineRuns.$inferSelect): RecordedPrompt {
  return {
    runKey: run.runKey,
    graph: run.graph,
    askedAt: run.startedAt,
    state: STATE_OF_STATUS[run.status],
    input: run.input,
  };
}
