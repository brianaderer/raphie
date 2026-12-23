import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase, runQuery } from "../support/database.ts";
import { LocalServer, replyWithEvents } from "../support/local-server.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

/**
 * Listing a run's checkpoints by its key, and resuming it from one (plans/11-checkpointer.md),
 * run as a person runs them, against a local stand-in for the model.
 */

const KEY = "test-key-that-must-not-be-shown";
const HELLO = replyWithEvents(eventsOfAnAnswer("m", ["Hello", " Jane."]));
const CHECKPOINT_LINE =
  /^([0-9a-f-]{36}) {2}(\S+) +(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)(?: {2}resumed from ([0-9a-f-]{36}))?$/gm;

let databaseUrl: string;
let logFolder: string;
let model: LocalServer;

beforeEach(async () => {
  databaseUrl = await createTestDatabase();
  logFolder = createScratchFolder("resume");
  model = await LocalServer.answering(HELLO);
});

afterEach(async () => {
  await model.close();
  removeScratchFolder(logFolder);
});

function cli(commandLine: string[], typedInput = ""): Promise<CliResult> {
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: KEY,
    OPENAI_BASE_URL: model.url,
    OPENAI_FIRST_BACKOFF_MS: "5",
    DATABASE_URL: databaseUrl,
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

describe("resume <run key> --from <checkpoint id>", () => {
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

  test("from a checkpoint id the run does not have, exits 2 naming it and sends nothing", async () => {
    const runKey = await aFinishedRun();
    const unknown = randomUUID();
    const result = await cli(["resume", runKey, "--from", unknown]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(unknown);
    expect(model.received).toHaveLength(1);
  });

  test("without --from, exits 2 and sends nothing", async () => {
    const runKey = await aFinishedRun();
    const result = await cli(["resume", runKey]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--from");
    expect(model.received).toHaveLength(1);
  });
});
