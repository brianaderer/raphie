import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase, runQuery } from "../support/database.ts";
import {
  EMBEDDINGS_ANSWERING,
  HIGH_CONFIDENCE_HINTS,
  INPUT_OPTIONS,
  INPUTS,
  modelWriting,
  PASSING_BODY,
} from "../support/email-graph.ts";
import { LocalServer, replyWith, replyWithEvents } from "../support/local-server.ts";
import { OpenAiStandIn } from "../support/openai-stand-in.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

/**
 * Listing a run's checkpoints by its key, and resuming it from one (plans/11-checkpointer.md),
 * run as a person runs them, against local stand-ins for the model and the helper. The one
 * `resume` command resumes a run of either graph.
 */

const KEY = "test-key-that-must-not-be-shown";
const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const CHECKPOINT_LINE =
  /^([0-9a-f-]{36}) {2}(\S+) +(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)(?: {2}resumed from ([0-9a-f-]{36}))?$/gm;

let databaseUrl: string;
let logFolder: string;
let model: LocalServer;
let helper: LocalServer;

beforeEach(async () => {
  databaseUrl = await createTestDatabase();
  logFolder = createScratchFolder("resume");
  model = await LocalServer.answering(HELLO);
  helper = await LocalServer.answering(replyWith(200, HIGH_CONFIDENCE_HINTS));
});

afterEach(async () => {
  await model.close();
  await helper.close();
  removeScratchFolder(logFolder);
});

function cli(commandLine: string[], typedInput = ""): Promise<CliResult> {
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: KEY,
    OPENAI_BASE_URL: model.url,
    OPENAI_FIRST_BACKOFF_MS: "5",
    DATABASE_URL: databaseUrl,
    HELPER_URL: helper.url,
  };
  return runCli(commandLine, { environment, typedInput });
}

async function aFinishedRun(): Promise<string> {
  const result = await cli(["test-model", "Say hello to Jane."]);
  const runKey = /^Run: (\S+)$/m.exec(result.stdout)?.[1];
  if (runKey === undefined) throw new Error(`no run key in:\n${result.stdout}${result.stderr}`);
  return runKey;
}

function checkpointsListed(result: CliResult) {
  return [...result.stdout.matchAll(CHECKPOINT_LINE)].map(([, id, step, at, resumedFrom]) => ({
    id: id ?? "",
    step,
    at,
    resumedFrom,
  }));
}

describe("list-checkpoints <run key>", () => {
  test("lists each checkpoint's id, its step and its UTC time to the millisecond, in order", async () => {
    const runKey = await aFinishedRun();
    const result = await cli(["list-checkpoints", runKey]);
    expect(result.exitCode).toBe(0);
    const listed = checkpointsListed(result);
    expect(listed.map((checkpoint) => checkpoint.step)).toEqual(["input", "__start__", "hello"]);
    const times = listed.map((checkpoint) => Date.parse(checkpoint.at ?? ""));
    expect(times).toEqual([...times].sort((earlier, later) => earlier - later));
  });

  test("lists the checkpoints LangGraph saved under the run's key", async () => {
    const runKey = await aFinishedRun();
    const saved = await runQuery(
      databaseUrl,
      "select checkpoint_id from checkpoints where thread_id = $1 order by checkpoint_id",
      [runKey],
    );
    const listed = checkpointsListed(await cli(["list-checkpoints", runKey]));
    expect(listed.map((checkpoint) => checkpoint.id)).toEqual(
      saved.map((row) => row.checkpoint_id),
    );
  });

  test("of a key no run has, exits 2 naming it", async () => {
    await aFinishedRun();
    const unknown = randomUUID();
    const result = await cli(["list-checkpoints", unknown]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(unknown);
  });

  test("without a run key, exits 2", async () => {
    const result = await cli(["list-checkpoints"]);
    expect(result.exitCode).toBe(2);
  });
});

describe("resume <run key> [--from <checkpoint id>]", () => {
  test("from an early checkpoint, sends the identical call again and prints the answer", async () => {
    const runKey = await aFinishedRun();
    const [input] = checkpointsListed(await cli(["list-checkpoints", runKey]));
    const result = await cli(["resume", runKey, "--from", input?.id ?? ""]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(`Run: ${runKey}`);
    expect(result.stdout).toContain("Hello Jane.");
    expect(model.received).toHaveLength(2);
    expect(model.received[1]?.body).toBe(model.received[0]?.body);
  });

  test("asks the person nothing", async () => {
    const runKey = await aFinishedRun();
    const [input] = checkpointsListed(await cli(["list-checkpoints", runKey]));
    const result = await cli(["resume", runKey, "--from", input?.id ?? ""], "Something typed\n");
    expect(result.stdout).not.toContain("Prompt");
    expect(model.received[1]?.body).not.toContain("Something typed");
  });

  test("the resumed run's checkpoints are listed after the ones it was resumed from", async () => {
    const runKey = await aFinishedRun();
    const [input] = checkpointsListed(await cli(["list-checkpoints", runKey]));
    await cli(["resume", runKey, "--from", input?.id ?? ""]);
    const listed = checkpointsListed(await cli(["list-checkpoints", runKey]));
    expect(listed.map((checkpoint) => checkpoint.step)).toEqual([
      "input",
      "__start__",
      "hello",
      "input",
      "__start__",
      "hello",
    ]);
    expect(listed[3]?.resumedFrom).toBe(input?.id);
  });

  test("of a key no run has, exits 2 naming it and sends nothing", async () => {
    await aFinishedRun();
    const unknown = randomUUID();
    const result = await cli(["resume", unknown, "--from", randomUUID()]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(unknown);
    expect(model.received).toHaveLength(1);
  });

  test("of a key no run has, with no checkpoint named, exits 2 naming it and creates no run", async () => {
    await aFinishedRun();
    const unknown = randomUUID();
    const result = await cli(["resume", unknown]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(unknown);
    const runs = await runQuery(databaseUrl, "select 1 from pipeline_runs where run_key = $1", [
      unknown,
    ]);
    expect(runs).toHaveLength(0);
  });

  test("of a key no run has, prints no run line, no log path and no tally before the error", async () => {
    await aFinishedRun();
    for (const named of [[], ["--from", randomUUID()]]) {
      const result = await cli(["resume", randomUUID(), ...named]);
      expect(result.stdout).toBe("");
    }
  });

  test("from a checkpoint id the run does not have, prints nothing before the error", async () => {
    const runKey = await aFinishedRun();
    const result = await cli(["resume", runKey, "--from", randomUUID()]);
    expect(result.stdout).toBe("");
  });

  test("from a checkpoint id the run does not have, exits 2 naming it and sends nothing", async () => {
    const runKey = await aFinishedRun();
    const unknown = randomUUID();
    const result = await cli(["resume", runKey, "--from", unknown]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(unknown);
    expect(model.received).toHaveLength(1);
  });

  test("without --from, continues from the run's last checkpoint: a finished run prints its saved answer and sends nothing", async () => {
    const runKey = await aFinishedRun();
    const result = await cli(["resume", runKey]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(`Run: ${runKey}`);
    expect(result.stdout).toContain("Hello Jane.");
    expect(model.received).toHaveLength(1);
  });

  test("a finished run whose saved answer repeats the key prints the answer without it", async () => {
    await model.close();
    model = await LocalServer.answering(
      replyWithEvents(eventsOfAnAnswer("m", ["Your key is ", KEY, "."])),
    );
    const runKey = await aFinishedRun();
    const result = await cli(["resume", runKey]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(`Your key is [hidden, ${KEY.length} characters].`);
    expect(result.stdout).not.toContain(KEY);
  });

  test("with --from and no checkpoint id, exits 2 and sends nothing", async () => {
    const runKey = await aFinishedRun();
    const result = await cli(["resume", runKey, "--from"]);
    expect(result.exitCode).toBe(2);
    expect(model.received).toHaveLength(1);
  });
});

describe("an email run, through the same commands", () => {
  let openAi: OpenAiStandIn;

  beforeEach(async () => {
    openAi = await OpenAiStandIn.start({
      responses: [modelWriting(PASSING_BODY)],
      embeddings: [EMBEDDINGS_ANSWERING],
    });
  });

  afterEach(async () => {
    await openAi.close();
  });

  function emailCli(
    commandLine: string[],
    settings: Record<string, string> = {},
  ): Promise<CliResult> {
    const environment = {
      LOG_DIRECTORY: logFolder,
      OPENAI_API_KEY: KEY,
      OPENAI_BASE_URL: openAi.url,
      OPENAI_FIRST_BACKOFF_MS: "5",
      DATABASE_URL: databaseUrl,
      HELPER_URL: helper.url,
      ...settings,
    };
    return runCli(commandLine, { environment });
  }

  function runKeyIn(result: CliResult): string {
    const runKey = /^Run: (\S+)$/m.exec(result.stderr)?.[1];
    if (runKey === undefined) throw new Error(`no run key in:\n${result.stdout}${result.stderr}`);
    return runKey;
  }

  async function aFinishedEmailRun(): Promise<string> {
    return runKeyIn(await emailCli(["write-email", ...INPUT_OPTIONS]));
  }

  test("list-checkpoints lists the email graph's steps", async () => {
    const runKey = await aFinishedEmailRun();
    const result = await emailCli(["list-checkpoints", runKey]);
    expect(result.exitCode).toBe(0);
    expect(checkpointsListed(result).map((checkpoint) => checkpoint.step)).toEqual([
      "input",
      "__start__",
      "hints",
      "prompt",
      "write",
      "guards",
      "alignment",
      "store",
    ]);
  });

  test("resumed with no checkpoint named, prints its saved email and calls neither the model nor the helper", async () => {
    const runKey = await aFinishedEmailRun();
    const result = await emailCli(["resume", runKey]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toContain(`Run: ${runKey}`);
    expect(result.stdout).toContain(PASSING_BODY);
    expect(openAi.responsesReceived()).toHaveLength(1);
    expect(openAi.embeddingsReceived()).toHaveLength(1);
    expect(helper.received).toHaveLength(1);
  });

  test("resumed from its first checkpoint, sends the model the identical call again", async () => {
    const runKey = await aFinishedEmailRun();
    const [first] = checkpointsListed(await emailCli(["list-checkpoints", runKey]));
    const result = await emailCli(["resume", runKey, "--from", first?.id ?? ""]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(PASSING_BODY);
    const [sent, sentAgain] = openAi.responsesReceived();
    expect(sentAgain?.body).toBe(sent?.body);
  });

  test("a run that failed because the helper was unavailable, resumed once it answers: the helper is asked again and the email is written", async () => {
    await helper.close();
    const stillFailing = Array.from({ length: 3 }, () => replyWith(503, { error: "unavailable" }));
    helper = await LocalServer.answering(...stillFailing, replyWith(200, HIGH_CONFIDENCE_HINTS));
    const failed = await emailCli(["write-email", ...INPUT_OPTIONS], {
      HELPER_FIRST_BACKOFF_MS: "5",
    });
    expect(failed.exitCode, failed.stderr).toBe(1);
    const runKey = runKeyIn(failed);
    expect(failed.stderr).toContain(`To resume it: npm run cli -- resume ${runKey}`);
    const resumed = await emailCli(["resume", runKey]);
    expect(resumed.exitCode, resumed.stderr).toBe(0);
    expect(resumed.stdout).toContain(PASSING_BODY);
    expect(helper.received).toHaveLength(4);
    expect(openAi.responsesReceived()).toHaveLength(1);
  });

  test("a run that failed because the helper was unavailable, resumed with no helper address set: the program's own stand-in is asked", async () => {
    const withoutAnAddress = { HELPER_URL: "", HELPER_FIRST_BACKOFF_MS: "5" };
    const failed = await emailCli(
      ["--helper-stub", "always-unavailable", "write-email", ...INPUT_OPTIONS],
      withoutAnAddress,
    );
    expect(failed.exitCode, failed.stderr).toBe(1);
    const resumed = await emailCli(["resume", runKeyIn(failed)], {
      ...withoutAnAddress,
      HELPER_STUB: "high-confidence",
    });
    expect(resumed.exitCode, resumed.stderr).toBe(0);
    expect(resumed.stdout).toContain(PASSING_BODY);
    expect(resumed.stderr).toContain(
      'The helper\'s stand-in is answering, playing "high-confidence".',
    );
    expect(helper.received).toHaveLength(0);
  });

  test("show-email shows the email from the row the run stored: the inputs it was written from, then the email exactly as it was printed", async () => {
    const written = await emailCli(["write-email", ...INPUT_OPTIONS]);
    const result = await emailCli(["show-email", runKeyIn(written)]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(`To: ${INPUTS.recipientName}, ${INPUTS.companyName}\n`);
    expect(result.stdout).not.toMatch(/^Prompt: /m);
    expect(`${result.stdout}\n`.endsWith(`\n\n${written.stdout}`)).toBe(true);
  });

  test("show-email reads the email's row and not the run's checkpoints: a row stored later is the one shown", async () => {
    const runKey = await aFinishedEmailRun();
    await runQuery(
      databaseUrl,
      `insert into emails (run_key, recipient_name, company_name, tone, company_description,
         hints_used, body, word_count, provider, model)
       select run_key, recipient_name, company_name, tone, company_description, hints_used,
         'Only the table holds this body.', 6, provider, model
       from emails where run_key = $1`,
      [runKey],
    );
    const result = await emailCli(["show-email", runKey]);
    expect(result.stdout.endsWith("\n\nOnly the table holds this body.")).toBe(true);
    expect(result.stdout).not.toContain(PASSING_BODY);
  });
});
