import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { EMAIL_CONDITIONS } from "../../src/agent/email-graph.ts";
import { readCases } from "../../src/evals/cases.ts";
import { paragraphsOf } from "../../src/evals/paragraphs.ts";
import type { SuiteReport } from "../../src/evals/suite-report.ts";
import { createTestDatabase } from "../support/database.ts";
import {
  FANTASTIC_BODY,
  HIGH_CONFIDENCE_HINTS,
  MODEL_UNAVAILABLE,
  modelWriting,
  PASSING_BODY,
} from "../support/email-graph.ts";
import { LocalServer, type Reply, replyWith } from "../support/local-server.ts";
import { ModelStandIn } from "../support/model-stand-in.ts";
import { type CliResult, runEntry } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

// Each test starts the suite as a person does, as a child process with the database, so each
// takes a few seconds.
vi.setConfig({ testTimeout: 60_000 });

const SMOKE_ENTRY = fileURLToPath(new URL("../../src/evals/smoke.ts", import.meta.url));
const COMPARE_ENTRY = fileURLToPath(new URL("../../src/evals/compare-results.ts", import.meta.url));
const KEY = "test-key-that-must-not-be-shown";
// Cheap enough that no test but the limit's comes near the limit.
const PRICES = "gpt-5.5=1/10,text-embedding-3-small=0.02";
const TWO_PARAGRAPH_BODY =
  "Riverline handles a lot of settlement questions on busy weekends.\n\n" +
  "Would a short call next week suit you?";
const THE_TWO_EXAMPLES = ["--cases", "brief-operator,brief-payments"];
const ONE_EXAMPLE = ["--cases", "brief-operator"];

let databaseUrl: string;
let scratch: string;
let model: ModelStandIn | undefined;
// Where HELPER_URL points in every test. The suite plays each case's answer through the
// program's own stand-in helper, so nothing may ever arrive here.
let helperAddressInTheEnvironment: LocalServer | undefined;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
});

beforeEach(() => {
  scratch = createScratchFolder("smoke");
});

afterEach(async () => {
  await model?.close();
  await helperAddressInTheEnvironment?.close();
  model = undefined;
  helperAddressInTheEnvironment = undefined;
  removeScratchFolder(scratch);
});

interface StandIns {
  writing?: Reply[];
  embedding?: Reply[];
}

async function startStandIns({ writing, embedding }: StandIns = {}) {
  model = await ModelStandIn.start({ writing: writing ?? [modelWriting(PASSING_BODY)], embedding });
  helperAddressInTheEnvironment = await LocalServer.answering(
    replyWith(200, { from: "elsewhere" }),
  );
}

/** A folder holding one case, whose helper scenario is the one named. */
function casesFolderWithOneCasePlaying(helperScenario: string): string {
  const folder = join(scratch, "cases");
  mkdirSync(folder);
  const inputs = readCases().find((each) => each.name === "brief-operator")?.inputs;
  const only = { why: "A case written by a test.", inputs, helperScenario };
  writeFileSync(join(folder, "written-by-a-test.json"), JSON.stringify(only));
  return folder;
}

function everySetting(more: Record<string, string> = {}): Record<string, string> {
  return {
    OPENAI_API_KEY: KEY,
    OPENAI_BASE_URL: model?.url ?? "",
    OPENAI_MAX_ATTEMPTS: "1",
    OPENAI_FIRST_BACKOFF_MS: "5",
    HELPER_URL: helperAddressInTheEnvironment?.url ?? "",
    HELPER_FIRST_BACKOFF_MS: "5",
    DATABASE_URL: databaseUrl,
    LOG_DIRECTORY: join(scratch, "logs"),
    SMOKE_RESULTS_DIRECTORY: join(scratch, "results"),
    SMOKE_LIMIT_USD: "5",
    SMOKE_PRICES: PRICES,
    ...more,
  };
}

function smoke(commandLine: string[], environment = everySetting()): Promise<CliResult> {
  return runEntry(SMOKE_ENTRY, commandLine, { environment });
}

function resultsFolders(): string[] {
  return readdirSync(join(scratch, "results"))
    .sort()
    .map((name) => join(scratch, "results", name));
}

function onlyResultsFolder(): string {
  const [folder, ...others] = resultsFolders();
  if (folder === undefined || others.length > 0) throw new Error("expected one results folder");
  return folder;
}

function resultsOf(folder = onlyResultsFolder()): SuiteReport {
  return JSON.parse(readFileSync(join(folder, "results.json"), "utf8"));
}

function reportOf(folder = onlyResultsFolder()): string {
  return readFileSync(join(folder, "report.md"), "utf8");
}

describe("before any call", () => {
  test("it refuses to start without the key, the limit or the prices, naming each, and calls nothing", async () => {
    await startStandIns();
    const { OPENAI_API_KEY, SMOKE_LIMIT_USD, SMOKE_PRICES, ...rest } = everySetting();
    const result = await smoke(ONE_EXAMPLE, rest);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toMatch(/OPENAI_API_KEY is not set/);
    expect(result.stderr).toMatch(/--limit-usd.*SMOKE_LIMIT_USD/);
    expect(result.stderr).toMatch(/SMOKE_PRICES has no price for gpt-5\.5, text-embedding-3-small/);
    expect(model?.received).toHaveLength(0);
    expect(helperAddressInTheEnvironment?.received).toHaveLength(0);
  });

  test("it names the one price that is missing", async () => {
    await startStandIns();
    const result = await smoke(ONE_EXAMPLE, everySetting({ SMOKE_PRICES: "gpt-5.5=1/10" }));
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toMatch(/no price for text-embedding-3-small\b/);
    expect(result.stderr).not.toMatch(/OPENAI_API_KEY|SMOKE_LIMIT_USD/);
  });

  test("a limit on the command line stands in for the setting", async () => {
    await startStandIns();
    const { SMOKE_LIMIT_USD, ...rest } = everySetting();
    const result = await smoke([...ONE_EXAMPLE, "--passes", "1", "--limit-usd", "0.75"], rest);
    expect(result.exitCode).toBe(0);
    expect(resultsOf().limitUsd).toBe(0.75);
  });

  test("an unknown case is refused, listing the cases there are", async () => {
    await startStandIns();
    const result = await smoke(["--cases", "brief-operatr"]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toMatch(/brief-operatr.*brief-operator/s);
    expect(model?.received).toHaveLength(0);
  });
});

describe("five passes on each of the brief's two examples, and nothing else", () => {
  interface TheRun {
    result: CliResult;
    results: SuiteReport;
    report: string;
    folder: string;
    writingRequests: { instructions: string; input: string }[];
    embeddingInputs: string[][];
    requestsToTheAddressInTheEnvironment: number;
  }
  let run: TheRun;
  let runFolder: string;

  afterAll(() => removeScratchFolder(runFolder));

  // One suite run, read by every test below: the stand-ins and the folder are gone after the first.
  beforeAll(async () => {
    scratch = createScratchFolder("smoke");
    runFolder = scratch;
    await startStandIns();
    const result = await smoke([...THE_TWO_EXAMPLES, "--passes", "5"]);
    const folder = onlyResultsFolder();
    run = {
      result,
      results: resultsOf(folder),
      report: reportOf(folder),
      folder,
      writingRequests: model?.writingRequests() ?? [],
      embeddingInputs: model?.embeddingInputs() ?? [],
      requestsToTheAddressInTheEnvironment: helperAddressInTheEnvironment?.received.length ?? 0,
    };
  });

  test("runs the email graph five times on each, and on no other case", () => {
    expect(run.result.exitCode).toBe(0);
    expect(run.results.cases.map((each) => [each.name, each.passes.length])).toEqual([
      ["brief-operator", 5],
      ["brief-payments", 5],
    ]);
    expect(run.writingRequests).toHaveLength(10);
  });

  test("asks the program's own stand-in helper once on every pass, and never the address in the environment", () => {
    const passes = run.results.cases.flatMap((each) => each.passes);
    const recordChecks = passes.flatMap((pass) =>
      pass.checks.filter((check) => /helper attempt/.test(check.detail ?? "")),
    );
    expect(recordChecks.map((check) => check.detail)).toEqual(
      Array.from({ length: 10 }, () => expect.stringMatching(/^1 helper attempt\(s\)/)),
    );
    expect(run.requestsToTheAddressInTheEnvironment).toBe(0);
  });

  test("plays each case's named answer: the operator example at high confidence, the payments example at low", () => {
    const [operator, payments] = run.results.cases;
    expect(operator?.helperScenario).toBe("high-confidence");
    expect(payments?.helperScenario).toBe("low-confidence");
    expect(operator?.passes.map((pass) => pass.helper?.treatment)).toEqual(
      Array.from({ length: 5 }, () => "known_facts"),
    );
    expect(payments?.passes.map((pass) => pass.helper)).toEqual(
      Array.from({ length: 5 }, () => ({
        treatment: "no_hints",
        hints: expect.objectContaining({ companyType: "b2b_platform", confidence: 0.15 }),
      })),
    );
  });

  test("names the scenario each case played in the report, and no helper address anywhere", () => {
    expect(run.report).toMatch(/^Helper's stand-in plays: high-confidence\.$/m);
    expect(run.report).toMatch(/^Helper's stand-in plays: low-confidence\.$/m);
    expect(run.report).not.toMatch(/https?:\/\//);
    expect(JSON.stringify(run.results)).not.toMatch(/helperUrl/);
  });

  test("never shows the writing model a sample email, nor any paragraph of one", () => {
    const samples = readCases().flatMap((each) => (each.sample ? [each.sample.body] : []));
    const sent = JSON.stringify(run.writingRequests);
    for (const paragraph of samples.flatMap(paragraphsOf)) {
      expect(sent).not.toContain(JSON.stringify(paragraph).slice(1, -1));
    }
  });

  test("embeds the reference texts once, then each new body, its paragraphs and company text in one request", () => {
    // The stand-in writes the same body every pass, and a text already embedded is not sent
    // again: one request for the references, then one for each case's first pass.
    const suiteRequests = run.embeddingInputs.filter(
      (inputs) => !isTheGraphsAlignmentRequest(inputs),
    );
    expect(suiteRequests).toHaveLength(3);
    expect(suiteRequests[1]).toEqual([
      PASSING_BODY,
      ...paragraphsOf(PASSING_BODY),
      expect.stringContaining("Riverline Sportsbook"),
    ]);
    expect(suiteRequests[2]).toEqual([expect.stringContaining("ApexPay Gaming")]);
  });

  test("leaves the email graph its own alignment request on every pass, as a real run makes it", () => {
    expect(run.embeddingInputs.filter(isTheGraphsAlignmentRequest)).toHaveLength(10);
  });

  test("keeps for each pass its email, drafts, guard verdicts, paragraph count, checks, scores, helper, key and time", () => {
    const pass = run.results.cases[0]?.passes[0];
    expect(pass).toMatchObject({
      pass: 1,
      passed: true,
      body: PASSING_BODY,
      paragraphCount: 3,
      helper: { treatment: "known_facts", hints: HIGH_CONFIDENCE_HINTS },
    });
    expect(pass?.email).toContain(PASSING_BODY);
    expect(pass?.drafts).toHaveLength(1);
    expect(pass?.drafts[0]?.verdicts).toHaveLength(EMAIL_CONDITIONS.length);
    expect(pass?.checks.every((check) => check.passed)).toBe(true);
    expect(Object.keys(pass?.scores ?? {})).toEqual(
      expect.arrayContaining([
        "similarity to the sample",
        "similarity to the sample, paragraph 1",
        "similarity to the sample, paragraph 3",
        "tone alignment",
        "input-output correlation, paragraph 2",
      ]),
    );
    expect(pass?.runKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(pass?.durationMs).toBeGreaterThan(0);
  });

  test("gives each case its aggregate: the shares and each score's figures", () => {
    const figures = run.results.cases[0]?.aggregate;
    expect(figures).toMatchObject({
      runs: 5,
      emailShare: 1,
      firstDraftPassShare: 1,
      passShare: 1,
      threeParagraphShare: 1,
    });
    expect(figures?.scores["similarity to the sample"]).toMatchObject({
      median: expect.any(Number),
      interquartileRange: 0,
    });
  });

  test("counts the model calls and the tokens the answers reported", () => {
    // The stand-in reports 20 input and 7 output tokens per writing answer, 8 per embedding one.
    expect(run.results.totals).toMatchObject({
      writingCalls: 10,
      writingAttempts: 10,
      embeddingCalls: 3,
      inputTokens: 200,
      outputTokens: 70,
      embeddingTokens: 24,
    });
  });

  test("writes a report a person can read, with the sample beside each of the two examples' emails", () => {
    const sample = readCases()[0]?.sample?.email ?? "";
    expect(run.report).toContain("# Smoke suite run");
    expect(run.report).toContain("## brief-operator");
    expect(run.report).toContain("### Pass 5");
    expect(run.report).toContain(sample.split("\n\n")[1]);
    expect(run.report).toContain(PASSING_BODY.split("\n\n")[1]);
    expect(run.report).toMatch(/Paragraphs: 3/);
    expect(run.report).toMatch(/similarity to the sample, paragraph 2/);
    expect(run.report).toMatch(/known_facts/);
    expect(run.report).toMatch(/Writing calls: 10/);
  });

  test("prints where the report is", () => {
    expect(run.result.stdout).toContain(join(run.folder, "report.md"));
  });
});

describe("what the environment says of the helper", () => {
  test("changes nothing: HELPER_STUB naming another scenario, the case's own answer is still played", async () => {
    await startStandIns();
    const environment = everySetting({ HELPER_STUB: "always-unavailable" });
    const result = await smoke([...ONE_EXAMPLE, "--passes", "1"], environment);
    const pass = resultsOf().cases[0]?.passes[0];
    expect(result.exitCode).toBe(0);
    expect(pass).toMatchObject({ passed: true, helper: { treatment: "known_facts" } });
    expect(helperAddressInTheEnvironment?.received).toHaveLength(0);
  });

  test("with no HELPER_URL at all, the suite runs the same", async () => {
    await startStandIns();
    const result = await smoke([...ONE_EXAMPLE, "--passes", "1"], everySetting({ HELPER_URL: "" }));
    expect(result.exitCode).toBe(0);
    expect(resultsOf().cases[0]?.passes[0]).toMatchObject({ passed: true });
  });
});

describe("a pass that fails is a result, and the suite goes on", () => {
  test("a model that fails leaves the pass failed with its reason, and the next pass runs", async () => {
    await startStandIns({ writing: [MODEL_UNAVAILABLE, modelWriting(PASSING_BODY)] });
    const result = await smoke([...ONE_EXAMPLE, "--passes", "2"]);
    const [failed, passed] = resultsOf().cases[0]?.passes ?? [];
    expect(result.exitCode).toBe(0);
    expect(failed).toMatchObject({ passed: false, failure: expect.stringMatching(/draft 1/) });
    expect(failed?.email).toBeUndefined();
    expect(passed).toMatchObject({ passed: true, body: PASSING_BODY });
  });

  test("a case whose helper is always unavailable leaves the pass failed with its reason, no email, and no writing call", async () => {
    await startStandIns();
    const SMOKE_CASES_DIRECTORY = casesFolderWithOneCasePlaying("always-unavailable");
    const result = await smoke(["--passes", "1"], everySetting({ SMOKE_CASES_DIRECTORY }));
    const pass = resultsOf().cases[0]?.passes[0];
    expect(result.exitCode).toBe(0);
    expect(pass).toMatchObject({
      passed: false,
      failure: expect.stringMatching(/HelperUnavailableError: .*answered, unavailable/),
    });
    expect(pass?.email).toBeUndefined();
    expect(pass?.usage.writingCalls).toBe(0);
    expect(reportOf()).toMatch(/Helper: not recorded/);
  });

  test("every draft rejected leaves each draft's guard verdicts and issues, and no email", async () => {
    await startStandIns({ writing: [modelWriting(FANTASTIC_BODY)] });
    await smoke([...ONE_EXAMPLE, "--passes", "1"], everySetting({ GUARDS_MAX_DRAFTS: "2" }));
    const pass = resultsOf().cases[0]?.passes[0];
    expect(pass?.failure).toMatch(/All 2 drafts were rejected/);
    expect(pass?.drafts.map((draft) => draft.passed)).toEqual([false, false]);
    const issues = pass?.drafts[1]?.verdicts.flatMap((verdict) => verdict.issues) ?? [];
    expect(issues.map((issue) => issue.condition)).toEqual(["no fantastic"]);
    expect(resultsOf().cases[0]?.aggregate).toMatchObject({
      emailShare: 0,
      guardRejections: { "no fantastic": 2, "no em dash": 0 },
    });
    expect(reportOf()).toMatch(/REJECTED: no fantastic "Your team does fantastic work/);
  });

  test("a body of two paragraphs fails its pass, and the share with three is reported", async () => {
    await startStandIns({
      writing: [modelWriting(TWO_PARAGRAPH_BODY), modelWriting(PASSING_BODY)],
    });
    await smoke([...ONE_EXAMPLE, "--passes", "2"]);
    const { passes, aggregate } = resultsOf().cases[0] ?? { passes: [] };
    expect(passes.map((pass) => [pass.paragraphCount, pass.passed])).toEqual([
      [2, false],
      [3, true],
    ]);
    expect(aggregate?.threeParagraphShare).toBe(0.5);
    expect(Object.entries(aggregate?.checkShares ?? {})).toContainEqual([
      expect.stringMatching(/^three paragraphs/),
      0.5,
    ]);
    expect(reportOf()).toMatch(/Passes with three paragraphs: 50%/);
  });

  test("an embedding request that fails leaves the email and its checks, with no scores and why", async () => {
    const vectors = replyWith(200, {
      object: "list",
      data: Array.from({ length: 6 }, (_, index) => ({
        object: "embedding",
        index,
        embedding: [index + 1, 1],
      })),
      model: "text-embedding-3-small",
      usage: { prompt_tokens: 8, total_tokens: 8 },
    });
    await startStandIns({ embedding: [vectors, MODEL_UNAVAILABLE] });
    const result = await smoke([...ONE_EXAMPLE, "--passes", "1"]);
    const pass = resultsOf().cases[0]?.passes[0];
    expect(result.exitCode).toBe(0);
    expect(pass).toMatchObject({ passed: true, body: PASSING_BODY, scores: {} });
    expect(pass?.scoresUnavailable).toMatch(/503|unavailable|overloaded/i);
    expect(pass?.checks.length).toBeGreaterThan(0);
  });
});

describe("what stops a suite run", () => {
  test("the spending limit: no pass starts whose worst case would cross it, and the finished ones are kept", async () => {
    await startStandIns();
    // A writing call costs 20 input tokens at $1,000 per million and 7 output at $1,000 per
    // million, so $0.027; with three drafts allowed, the next pass could cost $0.081 more.
    const prices = "gpt-5.5=1000/1000,text-embedding-3-small=0.02";
    const environment = everySetting({ SMOKE_PRICES: prices, SMOKE_LIMIT_USD: "0.1" });
    const result = await smoke([...ONE_EXAMPLE, "--passes", "3"], environment);
    const results = resultsOf();
    expect(result.exitCode).toBe(1);
    expect(results.cases[0]?.passes).toHaveLength(1);
    expect(results.stop).toMatch(/spending limit of \$0\.1 stopped the suite/);
    expect(reportOf()).toContain(results.stop);
    expect(model?.writingRequests()).toHaveLength(1);
  });

  test("reference texts that cannot be embedded: no case runs", async () => {
    await startStandIns({ embedding: [MODEL_UNAVAILABLE] });
    const result = await smoke([...ONE_EXAMPLE, "--passes", "2"]);
    expect(result.exitCode).toBe(1);
    expect(resultsOf().stop).toMatch(/reference texts could not be embedded/);
    expect(model?.writingRequests()).toHaveLength(0);
  });
});

describe("comparing two suite runs", () => {
  test("prints, per case and per score, the two medians and spreads side by side", async () => {
    await startStandIns({ writing: [modelWriting(PASSING_BODY)] });
    await smoke([...ONE_EXAMPLE, "--passes", "1"]);
    await smoke([...ONE_EXAMPLE, "--passes", "1"]);
    const [before, after] = resultsFolders();
    const result = await runEntry(COMPARE_ENTRY, [before ?? "", after ?? ""]);
    const scoreLine = result.stdout
      .split("\n")
      .find((line) => line.startsWith("| similarity to the sample |"));
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("## brief-operator");
    expect(
      scoreLine
        ?.split("|")
        .map((cell) => cell.trim())
        .filter(Boolean),
    ).toHaveLength(5);
  });

  test("a folder with no results in it is refused, naming the folder", async () => {
    const result = await runEntry(COMPARE_ENTRY, [scratch, scratch]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain(join(scratch, "results.json"));
  });
});

/** The graph asks for the body, the two tone texts and the company's details: four texts, no paragraphs. */
function isTheGraphsAlignmentRequest(inputs: string[]): boolean {
  return inputs.length === 4 && inputs[0] === PASSING_BODY;
}
