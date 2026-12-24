import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import { HintTreatment } from "../../src/agent/confidence.ts";
import { EveryDraftRejectedError, ModelFailedError } from "../../src/agent/email-errors.ts";
import {
  type EmailParts,
  EmailStep,
  emailHistory,
  resumeEmail,
  writeEmail,
} from "../../src/agent/email-graph.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import {
  EMBEDDINGS_ANSWERING,
  type EmailGraphRig,
  FANTASTIC_BODY,
  HIGH_CONFIDENCE_HINTS,
  MODEL_UNAVAILABLE,
  modelWriting,
  newRun,
  PASSING_BODY,
  partsAgainst,
  SETTINGS,
} from "../support/email-graph.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServer, type Reply, replyWith } from "../support/local-server.ts";
import { TEST_KEY } from "../support/model-handler.ts";

let databaseUrl: string;
let database: Database;
let checkpointer: Checkpointer;
const rigs: EmailGraphRig[] = [];

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
  database = await Database.connect(databaseUrl, failOnConnectionLost);
  await applyMigrations(database);
  checkpointer = await checkpointerFor(database);
});

afterAll(async () => {
  await database.close();
});

afterEach(async () => {
  for (const rig of rigs.splice(0)) {
    await rig.model.close();
    await rig.helper.close();
    await rig.embeddings.close();
    rmSync(rig.logFolder, { recursive: true });
  }
});

const MIDDLING_HINTS = replyWith(200, { ...HIGH_CONFIDENCE_HINTS, confidence: 0.5 });

async function rigWith(
  modelReplies: Reply[],
  helperReply: Reply = replyWith(200, HIGH_CONFIDENCE_HINTS),
) {
  const rig = {
    database,
    checkpointer,
    logFolder: mkdtempSync(join(tmpdir(), "raphie-email-checkpoints-")),
    model: await LocalServer.answering(...modelReplies),
    helper: await LocalServer.answering(helperReply),
    embeddings: await LocalServer.answering(EMBEDDINGS_ANSWERING),
  };
  rigs.push(rig);
  return rig;
}

describe("a rejected draft", () => {
  test("and its issues are in the run's checkpoints before the second model request is made", async () => {
    const run = newRun();
    let parts: EmailParts | undefined;
    let savedWhenAsked: unknown;
    const lookFirst: Reply = (response) => {
      if (parts === undefined)
        throw new Error("the model was asked before the run's parts were made");
      emailHistory(run.runKey, { checkpointer }).then((history) => {
        savedWhenAsked = history.at(-1)?.values.drafts;
        modelWriting(PASSING_BODY)(response);
      });
    };
    const rig = await rigWith([modelWriting(FANTASTIC_BODY), lookFirst]);
    parts = partsAgainst(rig).parts;
    await writeEmail(run, parts);
    expect(savedWhenAsked).toEqual([
      expect.objectContaining({
        number: 1,
        text: FANTASTIC_BODY,
        issues: [expect.objectContaining({ rule: expect.stringContaining("fantastic") })],
      }),
    ]);
  });
});

describe("a run stopped after a rejection", () => {
  test("resumed, asks the model once more, with the request the uninterrupted run would have sent", async () => {
    const uninterrupted = await rigWith([modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)]);
    await writeEmail(newRun(), partsAgainst(uninterrupted).parts);

    const stopped = await rigWith([modelWriting(FANTASTIC_BODY), MODEL_UNAVAILABLE]);
    const run = newRun();
    expect(await failureOf(writeEmail(run, partsAgainst(stopped).parts))).toBeInstanceOf(
      ModelFailedError,
    );
    const resumed = await rigWith([modelWriting(PASSING_BODY)]);
    const written = await resumeEmail(run, partsAgainst(resumed).parts);

    expect(written.drafts).toBe(2);
    expect(resumed.model.received).toHaveLength(1);
    expect(resumed.helper.received).toHaveLength(0);
    expect(resumed.model.received[0]?.body).toBe(uninterrupted.model.received[1]?.body);
  });

  test("resumed after the confidence lines changed, builds its rewrites with the treatment it first chose", async () => {
    const twoDrafts = [modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)];
    const uninterrupted = await rigWith(twoDrafts, MIDDLING_HINTS);
    await writeEmail(newRun(), partsAgainst(uninterrupted).parts);

    const stopped = await rigWith([MODEL_UNAVAILABLE], MIDDLING_HINTS);
    const run = newRun();
    await failureOf(writeEmail(run, partsAgainst(stopped).parts));
    const resumed = await rigWith(twoDrafts);
    const movedLines = { ...SETTINGS, helperConfidenceLines: { high: 0.3, low: 0.2 } };
    const written = await resumeEmail(run, partsAgainst(resumed, { settings: movedLines }).parts);

    expect(written.helper).toMatchObject({ treatment: HintTreatment.LikelyKind });
    expect(resumed.model.received[1]?.body).toBe(uninterrupted.model.received[1]?.body);
  });
});

describe("a finished run, resumed", () => {
  test("returns its saved email and score, and calls neither the helper, the model nor the embeddings", async () => {
    const first = await rigWith([modelWriting(PASSING_BODY)]);
    const run = newRun();
    const written = await writeEmail(run, partsAgainst(first).parts);
    const again = await rigWith([modelWriting(PASSING_BODY)]);
    expect(written.alignment).toMatchObject({ kind: "scored" });
    expect(await resumeEmail(run, partsAgainst(again).parts)).toEqual(written);
    expect(again.model.received).toHaveLength(0);
    expect(again.helper.received).toHaveLength(0);
    expect(again.embeddings.received).toHaveLength(0);
  });

  test("whose every draft was rejected, raises the same failure and calls nothing", async () => {
    const first = await rigWith([modelWriting(FANTASTIC_BODY)]);
    const run = newRun();
    const failure = await failureOf(writeEmail(run, partsAgainst(first).parts));
    const again = await rigWith([modelWriting(PASSING_BODY)]);
    const failureAgain = await failureOf(resumeEmail(run, partsAgainst(again).parts));
    expect(failureAgain).toBeInstanceOf(EveryDraftRejectedError);
    expect(failureAgain).toEqual(failure);
    expect(again.model.received).toHaveLength(0);
    expect(again.helper.received).toHaveLength(0);
  });
});

describe("a run resumed round the alignment score", () => {
  async function alignmentRowsOf(runKey: string) {
    return runQuery(
      databaseUrl,
      "select request_key from api_responses where run_key = $1 and step = 'alignment'",
      [runKey],
    );
  }

  async function writtenThenResumedAfter(step: EmailStep) {
    const run = newRun();
    const first = await rigWith([modelWriting(PASSING_BODY)]);
    const parts = partsAgainst(first).parts;
    await writeEmail(run, parts);
    const history = await emailHistory(run.runKey, parts);
    const checkpoint = history.find((each) => each.after === step);
    const again = await rigWith([]);
    await resumeEmail({ ...run, checkpointId: checkpoint?.id }, partsAgainst(again).parts);
    return { run, again };
  }

  test("from the checkpoint before it, sends the embeddings request again and stores it under the run", async () => {
    const { run, again } = await writtenThenResumedAfter(EmailStep.Guards);
    expect(again.embeddings.received).toHaveLength(1);
    const rows = await alignmentRowsOf(run.runKey);
    expect(new Set(rows.map((row) => row.request_key)).size).toBe(2);
  });

  test("from the checkpoint after it, sends nothing and stores nothing more", async () => {
    const { run, again } = await writtenThenResumedAfter(EmailStep.Alignment);
    expect(again.embeddings.received).toHaveLength(0);
    expect(await alignmentRowsOf(run.runKey)).toHaveLength(1);
  });
});

describe("the run's checkpoints", () => {
  test("follow the steps in order, round the loop once per rejection", async () => {
    const rig = await rigWith([modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)]);
    const run = newRun();
    const { parts } = partsAgainst(rig);
    await writeEmail(run, parts);
    const steps = (await emailHistory(run.runKey, { checkpointer }))
      .map((checkpoint) => checkpoint.after)
      .slice(2);
    expect(steps).toEqual([
      EmailStep.Hints,
      EmailStep.Prompt,
      EmailStep.Write,
      EmailStep.Guards,
      EmailStep.Prompt,
      EmailStep.Write,
      EmailStep.Guards,
      EmailStep.Alignment,
      EmailStep.Store,
    ]);
  });

  test("hold no model key", async () => {
    const rig = await rigWith([modelWriting(PASSING_BODY)]);
    const run = newRun();
    await writeEmail(run, partsAgainst(rig).parts);
    const [saved] = await runQuery(
      databaseUrl,
      `select coalesce((select string_agg(checkpoint::text || metadata::text, '') from checkpoints where thread_id = $1), '')
         || coalesce((select string_agg(encode(blob, 'escape'), '') from checkpoint_blobs where thread_id = $1), '')
         || coalesce((select string_agg(encode(blob, 'escape'), '') from checkpoint_writes where thread_id = $1), '')
         as everything`,
      [run.runKey],
    );
    expect(String(saved?.everything)).toContain("Riverline");
    expect(String(saved?.everything)).not.toContain(TEST_KEY);
  });
});
