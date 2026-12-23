import { randomUUID } from "node:crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase } from "../support/database.ts";
import {
  EMBEDDINGS_ANSWERING,
  FANTASTIC_BODY,
  HELPER_ANSWERING,
  INPUT_OPTIONS,
  INPUTS,
  MODEL_UNAVAILABLE,
  modelWriting,
  PASSING_BODY,
} from "../support/email-graph.ts";
import { LocalServer, type Reply } from "../support/local-server.ts";
import { OpenAiStandIn } from "../support/openai-stand-in.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const PASSING_EMAIL = `Hi Jordan,\n\n${PASSING_BODY}\n\nBest,\nRaphie\n`;

let databaseUrl: string;
let logFolder: string;
const standIns: { openAi: OpenAiStandIn; helper: LocalServer }[] = [];

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
});

beforeEach(() => {
  logFolder = createScratchFolder("write-email-resume");
});

afterEach(async () => {
  for (const { openAi, helper } of standIns.splice(0)) {
    await openAi.close();
    await helper.close();
  }
  removeScratchFolder(logFolder);
});

/** One run of the command against stand-ins of its own, so each run's calls are counted apart. */
async function writeEmail(model: Reply[], commandArguments: string[], typedLines: string[] = []) {
  const openAi = await OpenAiStandIn.start({
    responses: model,
    embeddings: [EMBEDDINGS_ANSWERING],
  });
  const helper = await LocalServer.answering(HELPER_ANSWERING);
  standIns.push({ openAi, helper });
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: "test-key",
    OPENAI_BASE_URL: openAi.url,
    OPENAI_FIRST_BACKOFF_MS: "5",
    HELPER_URL: helper.url,
    DATABASE_URL: databaseUrl,
  };
  const typedInput = typedLines.map((line) => `${line}\n`).join("");
  const result = await runCli(["write-email", ...commandArguments], { environment, typedInput });
  return { result, openAi, helper };
}

function runKeyOf(result: CliResult): string {
  const runKey = /^Run: (\S+)$/m.exec(result.stderr)?.[1];
  if (runKey === undefined) throw new Error(`no run key in:\n${result.stderr}`);
  return runKey;
}

describe("write-email --resume", () => {
  test("a run whose model failed, resumed once the model answers: asks the helper nothing, the model once, and prints the email", async () => {
    const failed = await writeEmail([MODEL_UNAVAILABLE], INPUT_OPTIONS);
    expect(failed.result.exitCode).toBe(1);
    const runKey = runKeyOf(failed.result);
    const resumed = await writeEmail([modelWriting(PASSING_BODY)], ["--resume", runKey]);
    expect(resumed.result.exitCode).toBe(0);
    expect(resumed.result.stdout).toBe(PASSING_EMAIL);
    expect(resumed.helper.received).toHaveLength(0);
    expect(resumed.openAi.responsesReceived()).toHaveLength(1);
    expect(runKeyOf(resumed.result)).toBe(runKey);
  });

  test("a finished run resumed prints the same email and score, and calls nothing", async () => {
    const first = await writeEmail([modelWriting(PASSING_BODY)], INPUT_OPTIONS);
    const again = await writeEmail(
      [modelWriting(PASSING_BODY)],
      ["--resume", runKeyOf(first.result)],
    );
    expect(again.result.exitCode).toBe(0);
    expect(again.result.stdout).toBe(first.result.stdout);
    const alignmentLine = /^Alignment.*$/m;
    expect(again.result.stderr.match(alignmentLine)?.[0]).toBe(
      first.result.stderr.match(alignmentLine)?.[0],
    );
    expect(again.helper.received).toHaveLength(0);
    expect(again.openAi.responsesReceived()).toHaveLength(0);
    expect(again.openAi.embeddingsReceived()).toHaveLength(0);
  });

  test("a run that ended with every draft rejected, resumed, prints its failure, calls nothing, and exits 1", async () => {
    const first = await writeEmail([modelWriting(FANTASTIC_BODY)], INPUT_OPTIONS);
    expect(first.result.exitCode).toBe(1);
    const again = await writeEmail(
      [modelWriting(PASSING_BODY)],
      ["--resume", runKeyOf(first.result)],
    );
    expect(again.result.exitCode).toBe(1);
    expect(again.result.stdout).toBe("");
    expect(again.result.stderr).toMatch(/^No email: all 3 drafts were rejected\.$/m);
    expect(again.openAi.responsesReceived()).toHaveLength(0);
  });

  test("a key with nothing saved under it starts a new run under that key and asks the questions", async () => {
    const runKey = randomUUID();
    const answers = [
      INPUTS.recipientName,
      INPUTS.companyName,
      INPUTS.companyDescription,
      INPUTS.tone,
    ];
    const { result } = await writeEmail(
      [modelWriting(PASSING_BODY)],
      ["--resume", runKey],
      answers,
    );
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toContain("Recipient's name: ");
    expect(runKeyOf(result)).toBe(runKey);
  });

  test("given with an input option, is refused with exit 2 and calls nothing", async () => {
    const { result, openAi } = await writeEmail(
      [modelWriting(PASSING_BODY)],
      ["--resume", randomUUID(), "--tone", "warm"],
    );
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--resume");
    expect(openAi.responsesReceived()).toHaveLength(0);
  });
});
