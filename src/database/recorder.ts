import { asc, eq } from "drizzle-orm";
import { wordsOf } from "../guards/sentences.ts";
import { withSecretsHidden, withSecretValuesRemoved } from "../logger/secrets.ts";
import type { Database } from "./database.ts";
import { apiResponses, emails, pipelineRuns } from "./schema.ts";

/**
 * What the program itself reads back about a run of the pipeline: that it started, with what,
 * how it ended, every response an outside service gave it, and each email it produced
 * (plans/09-database.md).
 */

export interface RunRecord {
  runKey: string;
  graph: string;
  status: "started" | "succeeded" | "failed";
  input: unknown;
  startedAt: Date;
  finishedAt: Date | null;
  failure: string | null;
}

/** One attempt on an outside service, as it is stored. */
export interface StoredResponse {
  runKey: string;
  /** Which part of the pipeline made the call. */
  step: string;
  /** The helper, or the provider and model. */
  service: string;
  /** The idempotency key the request carried, the same on each of its attempts. */
  requestKey: string;
  attempt: number;
  request: unknown;
  /** Absent when the attempt got no answer. */
  status?: number;
  response?: unknown;
  outcome: string;
  durationMs: number;
  /** When the attempt was sent, and when it was answered or given up on. */
  sentAt: Date;
  answeredAt: Date;
}

/** What the helper gave towards an email: no answer, or its hints and what was made of them. */
export type HelperPartOfEmail =
  | { kind: "no answer" }
  | {
      kind: "answered";
      /** The helper's answer as it was used. */
      hints: unknown;
      /** Whether the hints shaped the email. */
      used: boolean;
      /** The confidence that decided it. Absent when the helper answered without one. */
      confidence?: number;
    };

/** One email a run produced, with the brief's four answers it was written from. */
export interface ProducedEmail {
  runKey: string;
  recipientName: string;
  companyName: string;
  tone: (typeof emails.$inferInsert)["tone"];
  companyDescription: string;
  helper: HelperPartOfEmail;
  /** The email as the person was shown it. */
  body: string;
  /** The provider and the model that wrote the body. */
  provider: string;
  model: string;
}

/** A new run, as it is first recorded: its key, the graph that runs it, and what it was asked. */
export interface RunStart {
  runKey: string;
  graph: string;
  input: unknown;
}

/** A new run was given a key that a run already has; a run is continued only by a resume. */
export class RunKeyTakenError extends Error {
  constructor(runKey: string) {
    super(`A pipeline run is already recorded under the key ${runKey}.`);
    this.name = "RunKeyTakenError";
  }
}

export class RunNotFoundError extends Error {
  constructor(runKey: string) {
    super(`No pipeline run is recorded under the key ${runKey}.`);
    this.name = "RunNotFoundError";
  }
}

/** A response or an email was offered for a run that was never started, so it would belong to nothing. */
export class UnknownRunError extends Error {
  constructor(runKey: string, cause: unknown) {
    super(`Nothing can be stored for the run ${runKey}: no such run was started.`, {
      cause,
    });
    this.name = "UnknownRunError";
  }
}

const FOREIGN_KEY_VIOLATION = "23503";
const UNIQUE_VIOLATION = "23505";

/**
 * Nothing is stored with a secret in it, by the same two guards as the log: a field named as a
 * secret is held as its length, and each of the program's own secret values is removed wherever
 * it appears, so a key that a service repeats in an error text never reaches a row.
 */
export class RunRecorder {
  /**
   * @param secretValues The program's own secrets. None of them is stored, wherever it
   *   appears: a service may repeat a key back inside an answer, under any name.
   */
  constructor(
    private readonly database: Database,
    private readonly secretValues: readonly string[],
  ) {}

  /** A new run is recorded as started. A key a run already has raises RunKeyTakenError. */
  async startRun({ runKey, graph, input }: RunStart): Promise<void> {
    try {
      await this.database.orm.insert(pipelineRuns).values({
        runKey,
        graph,
        status: "started",
        input: this.withoutSecrets(input),
        startedAt: new Date(),
      });
    } catch (error) {
      if (codeOf(error) === UNIQUE_VIOLATION) throw new RunKeyTakenError(runKey);
      throw error;
    }
  }

  /** A run being resumed is marked started again; what it was asked and when it began are kept. */
  async restartRun(runKey: string): Promise<void> {
    await this.database.orm
      .update(pipelineRuns)
      .set({ status: "started", finishedAt: null, failure: null })
      .where(eq(pipelineRuns.runKey, runKey));
  }

  async finishRun(runKey: string): Promise<void> {
    await this.markEnded(runKey, { status: "succeeded", failure: null });
  }

  async failRun(runKey: string, failure: string): Promise<void> {
    const failureWithoutSecrets = this.withoutSecretValues(failure);
    await this.markEnded(runKey, { status: "failed", failure: failureWithoutSecrets });
  }

  async runOf(runKey: string): Promise<RunRecord> {
    const [run] = await this.database.orm
      .select()
      .from(pipelineRuns)
      .where(eq(pipelineRuns.runKey, runKey));
    if (!run) throw new RunNotFoundError(runKey);
    return run;
  }

  /** Stores one attempt, with every secret hidden. Storing the same attempt again changes nothing. */
  async storeResponse(response: StoredResponse): Promise<void> {
    try {
      await this.database.orm
        .insert(apiResponses)
        .values(this.rowOf(response))
        .onConflictDoNothing({ target: [apiResponses.requestKey, apiResponses.attempt] });
    } catch (error) {
      if (codeOf(error) === FOREIGN_KEY_VIOLATION)
        throw new UnknownRunError(response.runKey, error);
      throw error;
    }
  }

  /** The run's responses, in the order they were stored. */
  async responsesOf(runKey: string): Promise<StoredResponse[]> {
    const rows = await this.database.orm
      .select()
      .from(apiResponses)
      .where(eq(apiResponses.runKey, runKey))
      .orderBy(asc(apiResponses.id));
    return rows.map(responseOf);
  }

  /**
   * Stores one email the run produced, with every secret removed, as a row of its own: an email
   * is never updated, so a run resumed or run again adds another. A run that was never started
   * raises UnknownRunError.
   */
  async storeEmail(email: ProducedEmail): Promise<void> {
    try {
      await this.database.orm.insert(emails).values(this.emailRowOf(email));
    } catch (error) {
      if (codeOf(error) === FOREIGN_KEY_VIOLATION) throw new UnknownRunError(email.runKey, error);
      throw error;
    }
  }

  private async markEnded(
    runKey: string,
    ending: { status: RunRecord["status"]; failure: string | null },
  ): Promise<void> {
    const ended = await this.database.orm
      .update(pipelineRuns)
      .set({ ...ending, finishedAt: new Date() })
      .where(eq(pipelineRuns.runKey, runKey))
      .returning({ runKey: pipelineRuns.runKey });
    if (ended.length === 0) throw new RunNotFoundError(runKey);
  }

  private rowOf(response: StoredResponse): typeof apiResponses.$inferInsert {
    return {
      ...response,
      request: this.withoutSecrets(response.request),
      status: response.status ?? null,
      response: response.response === undefined ? null : this.withoutSecrets(response.response),
    };
  }

  private emailRowOf(email: ProducedEmail): typeof emails.$inferInsert {
    const { helper, ...asGiven } = email;
    const body = this.withoutSecretValues(email.body);
    return {
      ...asGiven,
      recipientName: this.withoutSecretValues(email.recipientName),
      companyName: this.withoutSecretValues(email.companyName),
      companyDescription: this.withoutSecretValues(email.companyDescription),
      ...this.hintColumnsOf(helper),
      body,
      wordCount: wordsOf(body).length,
    };
  }

  private hintColumnsOf(
    helper: HelperPartOfEmail,
  ): Pick<typeof emails.$inferInsert, "hints" | "hintsUsed" | "hintsConfidence"> {
    if (helper.kind === "no answer")
      return { hints: null, hintsUsed: false, hintsConfidence: null };
    return {
      hints: this.withoutSecrets(helper.hints),
      hintsUsed: helper.used,
      hintsConfidence: helper.confidence ?? null,
    };
  }

  private withoutSecretValues(text: string): string {
    return withSecretValuesRemoved(text, this.secretValues);
  }

  // The same two guards the request log applies: by the name of the field, then by the value.
  private withoutSecrets(value: unknown): unknown {
    const asItIsStored = JSON.stringify(withSecretsHidden(value));
    if (asItIsStored === undefined) return value;
    return JSON.parse(withSecretValuesRemoved(asItIsStored, this.secretValues));
  }
}

function responseOf(row: typeof apiResponses.$inferSelect): StoredResponse {
  const { id: _id, status, response, ...always } = row;
  return {
    ...always,
    ...(status === null ? {} : { status }),
    ...(response === null ? {} : { response }),
  };
}

/** The Postgres error code, which drizzle keeps on the error it wraps round the driver's. */
function codeOf(error: unknown): string | undefined {
  const cause = error instanceof Error ? error.cause : undefined;
  return (cause as { code?: string } | undefined)?.code;
}
