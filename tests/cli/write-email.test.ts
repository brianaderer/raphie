import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase, runQuery } from "../support/database.ts";
import {
  EM_DASH_BODY,
  EMBEDDINGS_ANSWERING,
  EMBEDDINGS_UNAVAILABLE,
  FANTASTIC_BODY,
  HELPER_ANSWERING,
  HELPER_UNAVAILABLE,
  INPUT_OPTIONS,
  INPUTS,
  MODEL_ANSWERING_NOTHING,
  MODEL_UNAVAILABLE,
  modelWriting,
  PASSING_BODY,
} from "../support/email-graph.ts";
import { LocalServer, type Reply, replyAfter, replyWith } from "../support/local-server.ts";
import { OpenAiStandIn } from "../support/openai-stand-in.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const PASSING_EMAIL = `Hi Jordan,\n\n${PASSING_BODY}\n\nBest,\nRaphie\n`;
const A_STACK_TRACE = /^\s+at /m;

let databaseUrl: string;
let logFolder: string;
let openAi: OpenAiStandIn | undefined;
let helper: LocalServer | undefined;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
});

beforeEach(() => {
  logFolder = createScratchFolder("write-email");
});

afterEach(async () => {
  await openAi?.close();
  await helper?.close();
  openAi = undefined;
  helper = undefined;
  removeScratchFolder(logFolder);
});

interface Stand {
  model: Reply[];
  embeddings?: Reply[];
  helper?: Reply[];
  environment?: Record<string, string>;
}

async function writeEmail(stand: Stand, commandLine = ["write-email", ...INPUT_OPTIONS]) {
  openAi = await OpenAiStandIn.start({
    responses: stand.model,
    embeddings: stand.embeddings ?? [EMBEDDINGS_ANSWERING],
  });
  helper = await LocalServer.answering(...(stand.helper ?? [HELPER_ANSWERING]));
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: "test-key",
    OPENAI_BASE_URL: openAi.url,
    OPENAI_FIRST_BACKOFF_MS: "5",
    HELPER_URL: helper.url,
    HELPER_FIRST_BACKOFF_MS: "5",
    HELPER_TOTAL_BUDGET_MS: "3000",
    HELPER_ATTEMPT_TIMEOUT_MS: "1000",
    DATABASE_URL: databaseUrl,
    ...stand.environment,
  };
  return runCli(commandLine, { environment });
}

function runKeyOf(result: CliResult): string {
  const runKey = /^Run: (\S+)$/m.exec(result.stderr)?.[1];
  if (runKey === undefined) throw new Error(`no run key in:\n${result.stderr}`);
  return runKey;
}

/** The position of each line in standard error, in the order given; -1 for one not there. */
function positionsIn(stderr: string, patterns: RegExp[]): number[] {
  return patterns.map((pattern) => stderr.search(pattern));
}

describe("write-email, a run whose first draft passes", () => {
  test("puts exactly the email on standard output: the greeting, the body and the sign-off", async () => {
    const result = await writeEmail({ model: [modelWriting(PASSING_BODY)] });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(PASSING_EMAIL);
  });

  test("shows on standard error, in order: the key, the helper, the hints, the draft, the score, the key and the log", async () => {
    const { stderr } = await writeEmail({ model: [modelWriting(PASSING_BODY)] });
    const positions = positionsIn(stderr, [
      /^Run: \S+$/m,
      /^Asking the helper about Riverline Sportsbook\. Waiting up to 3 seconds in all, at most 1 for each attempt\.$/m,
      /^Hints: confidence 0\.85, so every hint is given as fact\.$/m,
      /^Draft 1: writing$/m,
      /^Draft 1: checking$/m,
      /^Draft 1: passed$/m,
      /^Alignment, reported only and rejecting nothing: tone alignment -0\.200, input-output correlation 0\.960 \(text-embedding-3-small\)\.$/m,
      /^Log: \S+$/m,
    ]);
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(stderr.match(/^Run: \S+$/gm)).toHaveLength(2);
  });

  test("shows no word of the draft on standard error", async () => {
    const { stderr } = await writeEmail({ model: [modelWriting(PASSING_BODY)] });
    expect(stderr).not.toContain("settlement questions on busy weekends");
    expect(stderr).not.toContain("routine ones");
  });

  test("leaves a log at the path it prints", async () => {
    const result = await writeEmail({ model: [modelWriting(PASSING_BODY)] });
    const logPath = /^Log: (\S+)$/m.exec(result.stderr)?.[1] ?? "";
    expect(readFileSync(logPath, "utf8")).toContain(INPUTS.companyName);
  });

  test("records the run under the key it printed, with its inputs, as succeeded", async () => {
    const result = await writeEmail({ model: [modelWriting(PASSING_BODY)] });
    const [run] = await runQuery(
      databaseUrl,
      "select status, input from pipeline_runs where run_key = $1",
      [runKeyOf(result)],
    );
    expect(run).toEqual({ status: "succeeded", input: INPUTS });
  });
});

describe("write-email, when the helper fails or is slow", () => {
  test("a helper that answers 503 on every attempt: nothing on standard output; why, each attempt, the key and how to resume; exit 1", async () => {
    const result = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      helper: [HELPER_UNAVAILABLE],
    });
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    const positions = positionsIn(result.stderr, [
      /^No email: the helper was unavailable, and no email is written without its answer\.$/m,
      /^No usable answer after 3 attempt\(s\): answered, unavailable\.$/m,
      /^ {2}attempt 3: answered, unavailable \(503\)/m,
      /^To resume it: npm run cli -- resume \S+$/m,
      /^Log: \S+$/m,
    ]);
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(result.stderr.match(/^ {2}attempt \d: answered, unavailable \(503\)/gm)).toHaveLength(3);
    expect(result.stderr).not.toMatch(A_STACK_TRACE);
  });

  test("a helper that answers 503 on every attempt: no draft is asked for, and the model is never called", async () => {
    const result = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      helper: [HELPER_UNAVAILABLE],
    });
    expect(result.stderr).not.toMatch(/^Draft /m);
    expect(result.stderr).not.toContain("description alone");
    expect(openAi?.responsesReceived()).toHaveLength(0);
    expect(openAi?.embeddingsReceived()).toHaveLength(0);
  });

  test("a helper whose answer is not hints: says the answer could not be read, asks once, writes nothing; exit 1", async () => {
    const result = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      helper: [replyWith(200, ["not", "hints"])],
    });
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toMatch(
      /^No email: the helper's answer could not be read, and no email is written without it\.\nThe helper's answer is not an object of hints\.$/m,
    );
    expect(result.stderr).not.toContain("the helper was unavailable");
    expect(result.stderr).not.toMatch(/^Draft /m);
    expect(helper?.received).toHaveLength(1);
    expect(openAi?.responsesReceived()).toHaveLength(0);
  });

  test("with HELPER_STUB naming a scenario and no flag: the stand-in answers, and HELPER_URL is never asked", async () => {
    const result = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      helper: [HELPER_UNAVAILABLE],
      environment: { HELPER_STUB: "low-confidence" },
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(PASSING_EMAIL);
    expect(result.stderr).toMatch(/^Hints: confidence 0\.15, /m);
    expect(helper?.received).toHaveLength(0);
  });

  test("asking the stand-in: says so, and the scenario it plays, before the helper is asked", async () => {
    const { stderr } = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      environment: { HELPER_STUB: "low-confidence" },
    });
    const [standIn, asking] = positionsIn(stderr, [
      /^The helper's stand-in is answering, playing "low-confidence"\.$/m,
      /^Asking the helper about /m,
    ]);
    expect(standIn).toBeGreaterThan(-1);
    expect(standIn).toBeLessThan(asking ?? -1);
  });

  test("asking an address of the person's own: does not claim the stand-in is answering", async () => {
    const { stderr } = await writeEmail({ model: [modelWriting(PASSING_BODY)] });
    expect(stderr).not.toContain("stand-in");
  });

  test("a helper slower than its slow limit: a still-waiting line comes before the hints line", async () => {
    const { stderr } = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      helper: [replyAfter(500, HELPER_ANSWERING)],
      environment: { HELPER_SLOW_ALERT_MS: "100" },
    });
    const [waiting, hints] = positionsIn(stderr, [/^Still waiting on the helper/m, /^Hints: /m]);
    expect(waiting).toBeGreaterThan(-1);
    expect(waiting).toBeLessThan(hints ?? -1);
  });
});

describe("write-email, when the guards reject a draft", () => {
  test("shows draft 1 rejected with its issue and draft 2 passed; only the second is the email", async () => {
    const result = await writeEmail({
      model: [modelWriting(FANTASTIC_BODY), modelWriting(PASSING_BODY)],
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(PASSING_EMAIL);
    const positions = positionsIn(result.stderr, [
      /^Draft 1: rejected$/m,
      /^ {2}- The word "fantastic"/m,
      /^Draft 2: writing$/m,
      /^Draft 2: passed$/m,
    ]);
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  test("every draft rejected: nothing on standard output; the last draft labelled as rejected, with its issues; exit 1", async () => {
    const result = await writeEmail({
      model: [
        modelWriting(FANTASTIC_BODY),
        modelWriting(FANTASTIC_BODY),
        modelWriting(EM_DASH_BODY),
      ],
    });
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toMatch(/^No email: all 3 drafts were rejected\.$/m);
    expect(result.stderr).toMatch(/^The last draft, rejected and not an email:$/m);
    expect(result.stderr).toContain("  | Settlement questions pile up on weekends");
    expect(result.stderr).toMatch(/^Its issues:\n {2}- Em dashes/m);
    expect(result.stderr).toMatch(/^Log: \S+$/m);
    expect(openAi?.embeddingsReceived()).toHaveLength(0);
  });
});

describe("write-email, when the run cannot finish", () => {
  test("the model failing after its retries: nothing on standard output; each attempt, the key and how to resume; exit 1", async () => {
    const result = await writeEmail({ model: [MODEL_UNAVAILABLE] });
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr.match(/^ {2}attempt \d: answered, unavailable \(503\)/gm)?.length).toBe(3);
    const runKey = runKeyOf(result);
    expect(result.stderr).toContain(`To resume it: npm run cli -- resume ${runKey}`);
    expect(result.stderr).toMatch(/^Log: \S+$/m);
    expect(result.stderr).not.toMatch(A_STACK_TRACE);
  });

  test("the model answering with no text: nothing on standard output; says so in a line, with the key and how to resume, and no stack trace; exit 1", async () => {
    const result = await writeEmail({ model: [MODEL_ANSWERING_NOTHING] });
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toMatch(/^openai \S+ answered with no text\.$/m);
    const runKey = runKeyOf(result);
    expect(result.stderr).toContain(`To resume it: npm run cli -- resume ${runKey}`);
    expect(result.stderr).not.toContain("--resume");
    expect(result.stderr).toMatch(/^Log: \S+$/m);
    expect(result.stderr).not.toMatch(A_STACK_TRACE);
  });

  test("the embeddings failing: the email is still on standard output, and the alignment line says why there is no score", async () => {
    const result = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      embeddings: [EMBEDDINGS_UNAVAILABLE],
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(PASSING_EMAIL);
    expect(result.stderr).toMatch(/^Alignment: no score, because .+\.$/m);
  });

  test("a database nothing answers at: says so, asks nothing, calls neither the helper nor the model; exit 1", async () => {
    const result = await writeEmail(
      {
        model: [modelWriting(PASSING_BODY)],
        environment: { DATABASE_URL: "postgres://someone@127.0.0.1:9/raphie" },
      },
      ["write-email"],
    );
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("could not be reached");
    expect(result.stderr).not.toContain("Recipient's name");
    expect(result.stderr).not.toMatch(A_STACK_TRACE);
    expect(helper?.received).toHaveLength(0);
    expect(openAi?.responsesReceived()).toHaveLength(0);
  });

  test("asked to resume, does not know the option: names it, creates no run, calls nothing; exit 2", async () => {
    const runKey = randomUUID();
    const result = await writeEmail({ model: [modelWriting(PASSING_BODY)] }, [
      "write-email",
      "--resume",
      runKey,
    ]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--resume");
    expect(result.stderr).not.toMatch(A_STACK_TRACE);
    const runs = await runQuery(databaseUrl, "select 1 from pipeline_runs where run_key = $1", [
      runKey,
    ]);
    expect(runs).toHaveLength(0);
    expect(helper?.received).toHaveLength(0);
    expect(openAi?.responsesReceived()).toHaveLength(0);
  });

  test("with no key set: names the variable, calls nothing; exit 2", async () => {
    const result = await writeEmail({
      model: [modelWriting(PASSING_BODY)],
      environment: { OPENAI_API_KEY: "" },
    });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("OPENAI_API_KEY");
    expect(helper?.received).toHaveLength(0);
    expect(openAi?.responsesReceived()).toHaveLength(0);
  });
});
