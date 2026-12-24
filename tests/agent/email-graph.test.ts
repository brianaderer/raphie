import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { type Checkpointer, checkpointerFor } from "../../src/agent/checkpointer.ts";
import { HintTreatment } from "../../src/agent/confidence.ts";
import { EveryDraftRejectedError, ModelFailedError } from "../../src/agent/email-errors.ts";
import { resumeEmail } from "../../src/agent/email-graph.ts";
import { Tone } from "../../src/agent/email-state.ts";
import { toneText } from "../../src/agent/prompt/tone.ts";
import { Database } from "../../src/database/database.ts";
import { applyMigrations } from "../../src/database/migrations.ts";
import { EventName } from "../../src/events/events.ts";
import { BRIEF_CONDITIONS } from "../../src/guards/conditions/brief-conditions.ts";
import { ConditionCouldNotRunError, Guards } from "../../src/guards/guards.ts";
import { HelperUnavailableError } from "../../src/helper/helper-client.ts";
import { createTestDatabase, failOnConnectionLost, runQuery } from "../support/database.ts";
import {
  EM_DASH_BODY,
  EMBEDDING_MODEL,
  EMBEDDINGS_ANSWER,
  EMBEDDINGS_ANSWERING,
  EMBEDDINGS_UNAVAILABLE,
  type EmailGraphRig,
  FANTASTIC_BODY,
  HELPER_ANSWERING,
  HELPER_UNAVAILABLE,
  HIGH_CONFIDENCE_HINTS,
  INPUT_OUTPUT_CORRELATION,
  INPUTS,
  MODEL_UNAVAILABLE,
  modelRequestBody,
  modelWriting,
  PASSING_BODY,
  QUICK_HELPER_POLICY,
  runAgainst,
  SETTINGS,
  TONE_ALIGNMENT,
} from "../support/email-graph.ts";
import { failureOf } from "../support/failure-of.ts";
import { LocalServer, type Reply } from "../support/local-server.ts";
import { TEST_KEY } from "../support/model-handler.ts";

const PASSING_EMAIL = `Hi Jordan,\n\n${PASSING_BODY}\n\nBest,\nRaphie`;

let databaseUrl: string;
let database: Database;
let checkpointer: Checkpointer;
let rig: EmailGraphRig;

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
  await rig.model.close();
  await rig.helper.close();
  await rig.embeddings.close();
  rmSync(rig.logFolder, { recursive: true });
});

async function rigWith(
  modelReplies: Reply[],
  helperReplies: Reply[] = [HELPER_ANSWERING],
  embeddingsReply: Reply = EMBEDDINGS_ANSWERING,
) {
  rig = {
    database,
    checkpointer,
    logFolder: mkdtempSync(join(tmpdir(), "raphie-email-graph-")),
    model: await LocalServer.answering(...modelReplies),
    helper: await LocalServer.answering(...helperReplies),
    embeddings: await LocalServer.answering(embeddingsReply),
  };
  return rig;
}

function embeddingsInputsSent(): string[][] {
  return rig.embeddings.received.map((request) => JSON.parse(request.body).input);
}

beforeEach(() => {
  rig = undefined as unknown as EmailGraphRig;
});

describe("a run whose first draft passes", () => {
  test("asks the helper once and the model once, and returns the email", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    const written = await write();
    expect(written.email).toBe(PASSING_EMAIL);
    expect(rig.helper.received).toHaveLength(1);
    expect(rig.model.received).toHaveLength(1);
  });

  test("returns the run's key, the number of drafts, and what the helper gave", async () => {
    const { run, write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    expect(await write()).toMatchObject({
      runKey: run.runKey,
      drafts: 1,
      helper: {
        hints: HIGH_CONFIDENCE_HINTS,
        treatment: HintTreatment.KnownFacts,
      },
    });
  });

  test("asks the helper with the company's name the person typed", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    await write();
    expect(JSON.parse(rig.helper.received[0]?.body ?? "")).toEqual({ name: INPUTS.companyName });
  });

  test("gives the model the hints as the confidence's treatment has them", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    await write();
    expect(modelRequestBody(rig.model, 0).input).toContain("high volume");
  });

  test("tells the listener of the hints, then of the draft, in order", async () => {
    const { events, write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    await write();
    const ours = events
      .map((event) => event.name)
      .filter((name) => /^(hints|guards|draft) /.test(name));
    expect(ours).toEqual([
      EventName.HintsRequested,
      EventName.HintsReceived,
      EventName.DraftRequested,
      EventName.GuardsStreaming,
      EventName.GuardsChecking,
      EventName.GuardsPass,
    ]);
  });
});

describe("a helper that fails after the requester's retries", () => {
  test("ends the run with the helper's failure, carrying every attempt", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)], [HELPER_UNAVAILABLE]));
    const failure = await failureOf(write());
    expect(failure).toBeInstanceOf(HelperUnavailableError);
    expect((failure as HelperUnavailableError).message).toMatch(/3 attempt/);
    expect((failure as HelperUnavailableError).attempts).toHaveLength(
      QUICK_HELPER_POLICY.maxAttempts,
    );
  });

  test("never asks the model to write", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)], [HELPER_UNAVAILABLE]));
    await failureOf(write());
    expect(rig.model.received).toHaveLength(0);
    expect(rig.embeddings.received).toHaveLength(0);
  });

  test("the run is recorded as failed, with why", async () => {
    const { run, write } = runAgainst(
      await rigWith([modelWriting(PASSING_BODY)], [HELPER_UNAVAILABLE]),
    );
    await failureOf(write());
    const [row] = await runQuery(
      databaseUrl,
      "select status, failure from pipeline_runs where run_key = $1",
      [run.runKey],
    );
    expect(row).toEqual({ status: "failed", failure: expect.stringMatching(/3 attempt/) });
  });

  test("resumed under its key, the helper is asked again and the email is written", async () => {
    const stillFailing = [HELPER_UNAVAILABLE, HELPER_UNAVAILABLE, HELPER_UNAVAILABLE];
    const { run, parts, write } = runAgainst(
      await rigWith([modelWriting(PASSING_BODY)], [...stillFailing, HELPER_ANSWERING]),
    );
    await failureOf(write());
    expect((await resumeEmail({ runKey: run.runKey }, parts)).email).toBe(PASSING_EMAIL);
    expect(rig.helper.received).toHaveLength(stillFailing.length + 1);
  });
});

describe("a draft the guards reject", () => {
  test("is written again, and only the passing draft is returned", async () => {
    const { write } = runAgainst(
      await rigWith([modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)]),
    );
    const written = await write();
    expect(rig.model.received).toHaveLength(2);
    expect(written).toMatchObject({ email: PASSING_EMAIL, drafts: 2 });
  });

  test("goes back to the model whole, with its issues, in the next request", async () => {
    const { write } = runAgainst(
      await rigWith([modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)]),
    );
    await write();
    const rewrite = modelRequestBody(rig.model, 1).input;
    expect(rewrite).toContain(FANTASTIC_BODY);
    expect(rewrite).toContain('The word "fantastic"');
  });

  test("is followed by the next draft's request, numbered", async () => {
    const { events, write } = runAgainst(
      await rigWith([modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)]),
    );
    await write();
    const requested = events.filter((event) => event.name === EventName.DraftRequested);
    expect(requested).toEqual([
      { name: EventName.DraftRequested, draftNumber: 1 },
      { name: EventName.DraftRequested, draftNumber: 2 },
    ]);
  });

  test("is followed by a draft checked by every condition, not only the one that failed", async () => {
    const { events, write } = runAgainst(
      await rigWith([
        modelWriting(FANTASTIC_BODY),
        modelWriting(EM_DASH_BODY),
        modelWriting(PASSING_BODY),
      ]),
    );
    await write();
    const rejections = events.filter((event) => event.name === EventName.GuardsReject);
    expect(rejections[1]).toMatchObject({
      draftNumber: 2,
      issues: [expect.objectContaining({ condition: "no em dash" })],
    });
  });

  test("is judged with the greeting and the sign-off round it", async () => {
    const opensLikeTheGreeting = `Hi again from Raphie.\n\n${PASSING_BODY}`;
    const { events, write } = runAgainst(
      await rigWith([modelWriting(opensLikeTheGreeting), modelWriting(PASSING_BODY)]),
    );
    await write();
    expect(events.find((event) => event.name === EventName.GuardsReject)).toMatchObject({
      issues: [expect.objectContaining({ condition: "no repeated first word" })],
    });
  });
});

describe("when every draft is rejected", () => {
  test("the model is asked exactly three times, and the run fails with the last draft and its issues", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(FANTASTIC_BODY)]));
    const failure = await failureOf(write());
    expect(rig.model.received).toHaveLength(3);
    expect(failure).toBeInstanceOf(EveryDraftRejectedError);
    expect(failure).toMatchObject({
      draftCount: 3,
      lastDraft: {
        number: 3,
        text: FANTASTIC_BODY,
        issues: [expect.objectContaining({ rule: expect.stringContaining("fantastic") })],
      },
    });
  });

  test("with the limit set to 2, the model is asked exactly twice", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(FANTASTIC_BODY)]), {
      settings: { ...SETTINGS, maxDrafts: 2 },
    });
    await failureOf(write());
    expect(rig.model.received).toHaveLength(2);
  });

  test("the run is recorded as failed", async () => {
    const { run, write } = runAgainst(await rigWith([modelWriting(FANTASTIC_BODY)]));
    await failureOf(write());
    const [row] = await runQuery(
      databaseUrl,
      "select status from pipeline_runs where run_key = $1",
      [run.runKey],
    );
    expect(row).toEqual({ status: "failed" });
  });
});

describe("a run that cannot finish", () => {
  test("fails with the model's failure, carrying its attempts, when the model fails after its retries", async () => {
    const { write } = runAgainst(await rigWith([MODEL_UNAVAILABLE]));
    const failure = await failureOf(write());
    expect(failure).toBeInstanceOf(ModelFailedError);
    expect((failure as ModelFailedError).attempts).toHaveLength(3);
  });

  test("fails naming the condition when a condition's code raises", async () => {
    const broken = {
      name: "broken condition",
      rule: "never runs",
      check: async () => {
        throw new Error("no");
      },
    };
    const guards = new Guards([...BRIEF_CONDITIONS, broken]);
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]), { guards });
    const failure = await failureOf(write());
    expect(failure).toBeInstanceOf(ConditionCouldNotRunError);
    expect(failure).toMatchObject({ condition: "broken condition" });
  });
});

describe("a body that arrives with its own greeting or sign-off", () => {
  const GREETED_BODY = `Hi Jordan,\n\n${PASSING_BODY}`;
  const SIGNED_BODY = `${PASSING_BODY}\n\nBest,\nRaphie`;

  test("is a rejected draft: the model is asked again, and only the passing draft is returned", async () => {
    const { write } = runAgainst(
      await rigWith([modelWriting(SIGNED_BODY), modelWriting(PASSING_BODY)]),
    );
    const written = await write();
    expect(rig.model.received).toHaveLength(2);
    expect(written).toMatchObject({ email: PASSING_EMAIL, drafts: 2 });
  });

  test("is reported to the listener as a rejection whose issue quotes the salutation's line", async () => {
    const { events, write } = runAgainst(
      await rigWith([modelWriting(SIGNED_BODY), modelWriting(PASSING_BODY)]),
    );
    await write();
    expect(events.find((event) => event.name === EventName.GuardsReject)).toMatchObject({
      draftNumber: 1,
      issues: [expect.objectContaining({ excerpt: "Best," })],
    });
  });

  test("goes back to the model whole, with the issue, in the next request", async () => {
    const { write } = runAgainst(
      await rigWith([modelWriting(GREETED_BODY), modelWriting(PASSING_BODY)]),
    );
    await write();
    const rewrite = modelRequestBody(rig.model, 1).input;
    expect(rewrite).toContain(GREETED_BODY);
    expect(rewrite).toContain('"Hi Jordan,"');
  });

  test("counts against the limit of drafts: three such bodies fail the run with the last one", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(SIGNED_BODY)]));
    const failure = await failureOf(write());
    expect(rig.model.received).toHaveLength(3);
    expect(failure).toBeInstanceOf(EveryDraftRejectedError);
    expect(failure).toMatchObject({ lastDraft: { number: 3, text: SIGNED_BODY } });
  });
});

describe("the alignment score", () => {
  test("is returned with the email: both numbers and the embedding model", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    expect((await write()).alignment).toEqual({
      kind: "scored",
      toneAlignment: expect.closeTo(TONE_ALIGNMENT, 12),
      inputOutputCorrelation: expect.closeTo(INPUT_OUTPUT_CORRELATION, 12),
      embeddingModel: EMBEDDING_MODEL,
    });
  });

  test("measures the body alone against the tone asked for, the other tone and the company's details", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    await write();
    const [sent] = embeddingsInputsSent();
    expect(sent?.slice(0, 3)).toEqual([PASSING_BODY, toneText(Tone.Direct), toneText(Tone.Warm)]);
    expect(sent?.[3]).toContain(INPUTS.companyDescription);
    expect(modelRequestBody(rig.model, 0).input).toContain(sent?.[3]?.trim());
  });

  test("is asked for once, for the passing draft, and never for a rejected one", async () => {
    const { write } = runAgainst(
      await rigWith([modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)]),
    );
    await write();
    expect(embeddingsInputsSent()).toEqual([expect.arrayContaining([PASSING_BODY])]);
  });

  test("is not asked for when every draft is rejected", async () => {
    const { write } = runAgainst(await rigWith([modelWriting(FANTASTIC_BODY)]));
    await failureOf(write());
    expect(rig.embeddings.received).toHaveLength(0);
  });

  test("when the embeddings request fails after its retries, the email is still returned, with no score and why", async () => {
    const { run, write } = runAgainst(
      await rigWith([modelWriting(PASSING_BODY)], [HELPER_ANSWERING], EMBEDDINGS_UNAVAILABLE),
    );
    const written = await write();
    expect(written.email).toBe(PASSING_EMAIL);
    expect(written.alignment).toEqual({ kind: "unavailable", reason: expect.any(String) });
    const [row] = await runQuery(
      databaseUrl,
      "select status from pipeline_runs where run_key = $1",
      [run.runKey],
    );
    expect(row).toEqual({ status: "succeeded" });
  });
});

describe("the run's record", () => {
  async function storedSteps(runKey: string) {
    const rows = await runQuery(
      databaseUrl,
      "select step, service, attempt, status from api_responses where run_key = $1 order by id",
      [runKey],
    );
    return rows.map((row) => [row.step, row.service, row.attempt, row.status]);
  }

  test("holds the helper's call and every model call, each attempt whole, under its step", async () => {
    const { run, write } = runAgainst(
      await rigWith(
        [modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)],
        [HELPER_UNAVAILABLE, HELPER_ANSWERING],
      ),
    );
    await write();
    expect(await storedSteps(run.runKey)).toEqual([
      ["hints", "helper", 1, 503],
      ["hints", "helper", 2, 200],
      ["write", "openai gpt-5.5", 1, 200],
      ["write", "openai gpt-5.5", 1, 200],
      ["alignment", `openai ${EMBEDDING_MODEL}`, 1, 200],
    ]);
  });

  test("holds the alignment score's embeddings call whole: the body as sent, every vector, both times", async () => {
    const { run, write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    await write();
    const [row] = await runQuery(
      databaseUrl,
      `select request, response, outcome, sent_at, answered_at from api_responses
       where run_key = $1 and step = 'alignment'`,
      [run.runKey],
    );
    const { request, response, outcome, sent_at, answered_at } = row as {
      request: { body: unknown };
      response: unknown;
      outcome: string;
      sent_at: Date;
      answered_at: Date;
    };
    expect(request.body).toEqual(JSON.parse(rig.embeddings.received[0]?.body ?? "{}"));
    expect(response).toEqual(EMBEDDINGS_ANSWER);
    expect(outcome).toBe("answered");
    expect(answered_at.getTime()).toBeGreaterThanOrEqual(sent_at.getTime());
    expect(JSON.stringify(row)).not.toContain(TEST_KEY);
  });

  test("holds every attempt of an embeddings call that failed after its retries", async () => {
    const { run, write } = runAgainst(
      await rigWith([modelWriting(PASSING_BODY)], [HELPER_ANSWERING], EMBEDDINGS_UNAVAILABLE),
    );
    await write();
    const alignmentRows = (await storedSteps(run.runKey)).filter(([step]) => step === "alignment");
    expect(alignmentRows).toHaveLength(rig.embeddings.received.length);
    expect(alignmentRows.map(([, , , status]) => status)).toEqual(
      rig.embeddings.received.map(() => 503),
    );
  });

  test("holds the calls of a run the model failed, each attempt under its step", async () => {
    const { run, write } = runAgainst(await rigWith([MODEL_UNAVAILABLE]));
    await failureOf(write());
    const steps = (await storedSteps(run.runKey)).map(([step]) => step);
    expect(steps).toEqual(["hints", "write", "write", "write"]);
  });

  test("holds every attempt at the helper of a run the helper failed", async () => {
    const { run, write } = runAgainst(
      await rigWith([modelWriting(PASSING_BODY)], [HELPER_UNAVAILABLE]),
    );
    await failureOf(write());
    expect(await storedSteps(run.runKey)).toEqual([
      ["hints", "helper", 1, 503],
      ["hints", "helper", 2, 503],
      ["hints", "helper", 3, 503],
    ]);
  });

  test("stores what was sent to the helper exactly", async () => {
    const { run, write } = runAgainst(await rigWith([modelWriting(PASSING_BODY)]));
    await write();
    const [row] = await runQuery(
      databaseUrl,
      "select request from api_responses where run_key = $1 and step = 'hints'",
      [run.runKey],
    );
    expect(row?.request).toMatchObject({
      method: "POST",
      url: rig.helper.url,
      body: { name: INPUTS.companyName },
    });
  });
});
