import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import { EveryDraftRejectedError } from "../../src/agent/email-errors.ts";
import { resumeEmail, writeEmail } from "../../src/agent/email-graph.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { HelperUnavailableError } from "../../src/helper/helper-client.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import {
  EMBEDDINGS_ANSWERING,
  type EmailGraphRig,
  FANTASTIC_BODY,
  HELPER_ANSWERING,
  HELPER_UNAVAILABLE,
  HIGH_CONFIDENCE_HINTS,
  INPUTS,
  modelWriting,
  newRun,
  PASSING_BODY,
  partsAgainst,
} from "../support/email-graph.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServer, type Reply, replyWith } from "../support/local-server.ts";

/**
 * The email graph writes one row to `emails` for each email it produces, and none otherwise
 * (plans/09-database.md), against the real Postgres and read straight from the table.
 */

const PASSING_EMAIL = `Hi Jordan,\n\n${PASSING_BODY}\n\nBest,\nRaphie`;
const WORDS_IN_THE_PASSING_EMAIL = PASSING_EMAIL.split(/\s+/).length;
const LOW_CONFIDENCE_HINTS = { ...HIGH_CONFIDENCE_HINTS, confidence: 0.15 };
const MIDDLING_HINTS = { ...HIGH_CONFIDENCE_HINTS, confidence: 0.5 };
const THREE_FAILURES = [HELPER_UNAVAILABLE, HELPER_UNAVAILABLE, HELPER_UNAVAILABLE];

interface Store {
  url: string;
  database: Database;
  checkpointer: Checkpointer;
}

let store: Store;
const rigs: EmailGraphRig[] = [];

async function newStore(): Promise<Store> {
  const url = await createTestDatabase();
  const database = await Database.connect(url, failOnConnectionLost);
  await applyMigrations(database);
  return { url, database, checkpointer: await checkpointerFor(database) };
}

beforeAll(async () => {
  store = await newStore();
});

afterAll(async () => {
  await store.database.close();
});

afterEach(async () => {
  for (const rig of rigs.splice(0)) {
    await rig.model.close();
    await rig.helper.close();
    await rig.embeddings.close();
    rmSync(rig.logFolder, { recursive: true });
  }
});

async function rigWith(
  modelReplies: Reply[],
  helperReplies: Reply[] = [HELPER_ANSWERING],
  within: Store = store,
): Promise<EmailGraphRig> {
  const rig = {
    database: within.database,
    checkpointer: within.checkpointer,
    logFolder: mkdtempSync(join(tmpdir(), "raphie-email-row-")),
    model: await LocalServer.answering(...modelReplies),
    helper: await LocalServer.answering(...helperReplies),
    embeddings: await LocalServer.answering(EMBEDDINGS_ANSWERING),
  };
  rigs.push(rig);
  return rig;
}

function emailRowsOf(runKey: string, within: Store = store): Promise<Record<string, unknown>[]> {
  return runQuery(within.url, "select * from emails where run_key = $1 order by id", [runKey]);
}

async function statusOf(runKey: string, within: Store = store): Promise<unknown> {
  const [run] = await runQuery(
    within.url,
    "select status, failure from pipeline_runs where run_key = $1",
    [runKey],
  );
  return run;
}

async function rowOfAnEmailWrittenWith(hints: unknown): Promise<Record<string, unknown>> {
  const rig = await rigWith([modelWriting(PASSING_BODY)], [replyWith(200, hints)]);
  const run = newRun();
  await writeEmail(run, partsAgainst(rig).parts);
  const rows = await emailRowsOf(run.runKey);
  expect(rows).toHaveLength(1);
  return rows[0] ?? {};
}

describe("a run that produces an email", () => {
  test("stores it as one row: the four inputs, the email as returned, its word count, and the provider and model that wrote it", async () => {
    const rig = await rigWith([modelWriting(PASSING_BODY)]);
    const run = newRun();
    const written = await writeEmail(run, partsAgainst(rig).parts);
    expect(written.email).toBe(PASSING_EMAIL);
    expect(await emailRowsOf(run.runKey)).toEqual([
      expect.objectContaining({
        recipient_name: INPUTS.recipientName,
        company_name: INPUTS.companyName,
        tone: INPUTS.tone,
        company_description: INPUTS.companyDescription,
        body: PASSING_EMAIL,
        word_count: WORDS_IN_THE_PASSING_EMAIL,
        provider: written.provider,
        model: written.model,
      }),
    ]);
  });

  test("on a confident answer, stores the helper's whole answer, that it was used, and its confidence", async () => {
    expect(await rowOfAnEmailWrittenWith(HIGH_CONFIDENCE_HINTS)).toMatchObject({
      hints: HIGH_CONFIDENCE_HINTS,
      hints_used: true,
      hints_confidence: 0.85,
    });
  });

  test("on a middling answer, of which the model is given the broad hints only, still stores the whole answer as used", async () => {
    expect(await rowOfAnEmailWrittenWith(MIDDLING_HINTS)).toMatchObject({
      hints: MIDDLING_HINTS,
      hints_used: true,
      hints_confidence: 0.5,
    });
  });

  test("on an answer too unsure to give the model, stores the whole answer as not used, with its confidence", async () => {
    expect(await rowOfAnEmailWrittenWith(LOW_CONFIDENCE_HINTS)).toMatchObject({
      hints: LOW_CONFIDENCE_HINTS,
      hints_used: false,
      hints_confidence: 0.15,
    });
  });

  test("after a rejected draft, stores one row, holding the draft that passed", async () => {
    const rig = await rigWith([modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)]);
    const run = newRun();
    await writeEmail(run, partsAgainst(rig).parts);
    expect((await emailRowsOf(run.runKey)).map((row) => row.body)).toEqual([PASSING_EMAIL]);
  });

  test("is marked succeeded", async () => {
    const rig = await rigWith([modelWriting(PASSING_BODY)]);
    const run = newRun();
    await writeEmail(run, partsAgainst(rig).parts);
    expect(await statusOf(run.runKey)).toEqual({ status: "succeeded", failure: null });
  });
});

describe("a run that produces no email", () => {
  test("because the helper failed, stores no row", async () => {
    const rig = await rigWith([modelWriting(PASSING_BODY)], [HELPER_UNAVAILABLE]);
    const run = newRun();
    const failure = await failureOf(writeEmail(run, partsAgainst(rig).parts));
    expect(failure).toBeInstanceOf(HelperUnavailableError);
    expect(await emailRowsOf(run.runKey)).toEqual([]);
  });

  test("because every draft was rejected, stores no row", async () => {
    const rig = await rigWith([modelWriting(FANTASTIC_BODY)]);
    const run = newRun();
    const failure = await failureOf(writeEmail(run, partsAgainst(rig).parts));
    expect(failure).toBeInstanceOf(EveryDraftRejectedError);
    expect(await emailRowsOf(run.runKey)).toEqual([]);
  });
});

describe("a resumed run", () => {
  test("that had finished answers with its saved email and adds no row", async () => {
    const first = await rigWith([modelWriting(PASSING_BODY)]);
    const run = newRun();
    await writeEmail(run, partsAgainst(first).parts);
    const again = await rigWith([modelWriting(PASSING_BODY)]);
    const resumed = await resumeEmail(run, partsAgainst(again).parts);
    expect(resumed.email).toBe(PASSING_EMAIL);
    expect(await emailRowsOf(run.runKey)).toHaveLength(1);
  });

  test("that had failed before any email, and now writes one, stores that one row", async () => {
    const rig = await rigWith([modelWriting(PASSING_BODY)], [...THREE_FAILURES, HELPER_ANSWERING]);
    const run = newRun();
    const { parts } = partsAgainst(rig);
    await failureOf(writeEmail(run, parts));
    await resumeEmail(run, parts);
    expect((await emailRowsOf(run.runKey)).map((row) => row.body)).toEqual([PASSING_EMAIL]);
  });
});

describe("a run whose email cannot be stored", () => {
  // A database of its own, whose emails table is taken away, so the insert really fails.
  let withoutEmails: Store;

  beforeAll(async () => {
    withoutEmails = await newStore();
    await runQuery(withoutEmails.url, "alter table emails rename to emails_taken_away");
  });

  afterAll(async () => {
    await withoutEmails.database.close();
  });

  test("fails with the database's error, and is recorded as failed, not succeeded", async () => {
    const rig = await rigWith([modelWriting(PASSING_BODY)], [HELPER_ANSWERING], withoutEmails);
    const run = newRun();
    const failure = await failureOf(writeEmail(run, partsAgainst(rig).parts));
    expect(String((failure as Error).cause ?? failure)).toContain("emails");
    expect(await statusOf(run.runKey, withoutEmails)).toEqual({
      status: "failed",
      failure: expect.stringContaining("emails"),
    });
  });
});
