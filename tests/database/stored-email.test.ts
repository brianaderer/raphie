import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { resultOf } from "../../src/database/recorded-prompts.ts";
import { type ProducedEmail, RunRecorder, UnknownRunError } from "../../src/database/recorder.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import { failureOf } from "../support/failure-of.ts";

/**
 * The one writer of the `emails` table (plans/09-database.md), against the real Postgres: what
 * it stores is read back by the email viewer's own query and straight from the table.
 */

const KEY = "sk-test-key-that-must-not-be-stored";
// Spaces at both ends, a Windows line end, a blank line, letters outside ASCII and a last line
// end: everything a reflow or a trim would change.
const AWKWARD_BODY = "  Hi Jane,\r\n\nThe café's queue — gone.\n\nRaphie  \n";
// A word is whatever stands between spaces, as the guards count one, so the dash is a word.
const WORDS_IN_THE_AWKWARD_BODY = 8;
const HINTS = { vertical: "bakery", operatingRegions: ["FR"], confidence: 0.85 };

let url: string;
let database: Database;
let recorder: RunRecorder;

beforeAll(async () => {
  url = await createTestDatabase();
  database = await Database.connect(url, failOnConnectionLost);
  await applyMigrations(database);
  recorder = new RunRecorder(database, [KEY]);
});

afterAll(async () => {
  await database.close();
});

async function aFinishedRun(): Promise<string> {
  const runKey = randomUUID();
  await recorder.startRun({ runKey, graph: "email", input: { companyName: "Acme" } });
  await recorder.finishRun(runKey);
  return runKey;
}

function anEmail(runKey: string, more: Partial<ProducedEmail> = {}): ProducedEmail {
  return {
    runKey,
    recipientName: "Jane",
    companyName: "Acme",
    tone: "warm",
    companyDescription: "A bakery with a long phone queue.",
    helper: { kind: "answered", hints: HINTS, used: true, confidence: 0.85 },
    body: AWKWARD_BODY,
    provider: "openai",
    model: "gpt-5.5",
    ...more,
  };
}

async function emailRowsOf(runKey: string): Promise<Record<string, unknown>[]> {
  return runQuery(url, "select * from emails where run_key = $1 order by id", [runKey]);
}

describe("a stored email", () => {
  test("is the run's result as the viewer reads it: the body byte for byte, with the four inputs", async () => {
    const runKey = await aFinishedRun();
    await recorder.storeEmail(anEmail(runKey));
    expect((await resultOf(database, runKey)).outcome).toEqual({
      kind: "email",
      body: AWKWARD_BODY,
      recipientName: "Jane",
      companyName: "Acme",
      tone: "warm",
      companyDescription: "A bakery with a long phone queue.",
    });
  });

  test("is one row holding the helper's hints, that they were used, the confidence, the word count, the provider and the model", async () => {
    const runKey = await aFinishedRun();
    await recorder.storeEmail(anEmail(runKey));
    const rows = await emailRowsOf(runKey);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      hints: HINTS,
      hints_used: true,
      hints_confidence: 0.85,
      word_count: WORDS_IN_THE_AWKWARD_BODY,
      provider: "openai",
      model: "gpt-5.5",
    });
    expect(rows[0]?.created_at).toBeInstanceOf(Date);
  });

  test("whose hints were given and left out of the email says they were not used, and keeps them", async () => {
    const runKey = await aFinishedRun();
    const helper = { kind: "answered", hints: HINTS, used: false, confidence: 0.15 } as const;
    await recorder.storeEmail(anEmail(runKey, { helper }));
    expect((await emailRowsOf(runKey))[0]).toMatchObject({
      hints: HINTS,
      hints_used: false,
      hints_confidence: 0.15,
    });
  });

  test("whose helper answered without a confidence has none", async () => {
    const runKey = await aFinishedRun();
    const helper = { kind: "answered", hints: { vertical: "bakery" }, used: false } as const;
    await recorder.storeEmail(anEmail(runKey, { helper }));
    expect((await emailRowsOf(runKey))[0]).toMatchObject({
      hints: { vertical: "bakery" },
      hints_confidence: null,
    });
  });

  test("written with no answer from the helper has no hints, none used, and no confidence", async () => {
    const runKey = await aFinishedRun();
    await recorder.storeEmail(anEmail(runKey, { helper: { kind: "no answer" } }));
    expect((await emailRowsOf(runKey))[0]).toMatchObject({
      hints: null,
      hints_used: false,
      hints_confidence: null,
    });
  });

  test("counts the words of its body, however they are spaced", async () => {
    const runKey = await aFinishedRun();
    await recorder.storeEmail(anEmail(runKey, { body: "one  two\n\nthree\tfour\n" }));
    expect((await emailRowsOf(runKey))[0]?.word_count).toBe(4);
  });

  test("stored again under the same run is another row, and the later one is the run's result", async () => {
    const runKey = await aFinishedRun();
    await recorder.storeEmail(anEmail(runKey, { body: "the first" }));
    await recorder.storeEmail(anEmail(runKey, { body: "the second" }));
    expect((await emailRowsOf(runKey)).map((row) => row.body)).toEqual(["the first", "the second"]);
    expect((await resultOf(database, runKey)).outcome).toMatchObject({ body: "the second" });
  });

  test("for a run that was never started is refused, naming the key, and nothing is stored", async () => {
    const neverStarted = randomUUID();
    const failure = await failureOf(recorder.storeEmail(anEmail(neverStarted)));
    expect(failure).toBeInstanceOf(UnknownRunError);
    expect(String(failure)).toContain(neverStarted);
    expect(await emailRowsOf(neverStarted)).toEqual([]);
  });
});

describe("the program's own secret, in an email that is stored", () => {
  async function storedTextOf(email: Partial<ProducedEmail>): Promise<string> {
    const runKey = await aFinishedRun();
    await recorder.storeEmail(anEmail(runKey, email));
    return JSON.stringify(await emailRowsOf(runKey));
  }

  test("is not in its body", async () => {
    const stored = await storedTextOf({ body: `Hi Jane,\n\nYour key is ${KEY}, we think.` });
    expect(stored).toContain("we think.");
    expect(stored).not.toContain(KEY);
  });

  test("is not in the company's description", async () => {
    const stored = await storedTextOf({ companyDescription: `A bakery whose key is ${KEY} today` });
    expect(stored).toContain("A bakery whose key is");
    expect(stored).not.toContain(KEY);
  });

  test("is not in the recipient's name or the company's name", async () => {
    const stored = await storedTextOf({ recipientName: `Jane ${KEY}`, companyName: `${KEY} Ltd` });
    expect(stored).toContain("Ltd");
    expect(stored).not.toContain(KEY);
  });

  test("is not in the helper's hints, which a faulty service may fill with anything", async () => {
    const hints = { vertical: `bakery ${KEY}`, Authorization: `Bearer ${KEY}` };
    const stored = await storedTextOf({ helper: { kind: "answered", hints, used: true } });
    expect(stored).toContain("bakery");
    expect(stored).not.toContain(KEY);
  });
});
