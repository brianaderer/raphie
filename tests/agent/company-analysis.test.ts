import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { analyseCompany, COMPANY_ANALYSIS_STEP } from "../../src/agent/company-analysis.ts";
import { CompanyAnswerMisfitError } from "../../src/helper-mock/company-answer-misfit.ts";
import { RequestBudgetSpentError } from "../../src/requester/requester.ts";
import { LocalServer, replyWith, replyWithEvents } from "../support/local-server.ts";
import { type HandlerAndItsRecords, handlerAgainst } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";

const FACTS = {
  vertical: "igaming",
  companyType: "operator",
  operatingRegions: ["US", "CA"],
  supportMotion: "high_volume",
  isCryptoRelated: false,
  kycAmlIntensity: "high",
};
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
const NAMED = { name: "Northwind Wagers", description: "" };
const DESCRIBED = { name: "Southwind Odds", description: "Sells odds feeds to sportsbooks." };

let logFolder: string;
let server: LocalServer | undefined;

beforeEach(() => {
  logFolder = mkdtempSync(join(tmpdir(), "raphie-company-analysis-"));
});

afterEach(async () => {
  await server?.close();
  server = undefined;
  rmSync(logFolder, { recursive: true });
});

function answering(text: string) {
  return replyWithEvents(eventsOfAnAnswer("m", [text]));
}

async function analysisAgainst(...replies: Parameters<typeof LocalServer.answering>) {
  server = await LocalServer.answering(...replies);
  const records = handlerAgainst(server, logFolder);
  const analyse = (company: { name: string; description: string }) =>
    analyseCompany(company, { handler: records.handler });
  return { records, analyse };
}

async function failureOf(running: Promise<unknown>): Promise<Error> {
  return running.then(
    () => {
      throw new Error("the analysis succeeded, and was expected to fail");
    },
    (error: Error) => error,
  );
}

function bodySent(index = 0): { instructions?: string; input?: string; prompt_cache_key?: string } {
  return JSON.parse(server?.received[index]?.body ?? "{}");
}

describe("the company analysis", () => {
  test("a model that answers the six facts gives those facts back, each as answered", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    expect(await analyse(NAMED)).toEqual(FACTS);
  });

  test("asks the model under its step's name, which is the request's cache key", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse(NAMED);
    expect(bodySent().prompt_cache_key).toBe(COMPANY_ANALYSIS_STEP);
  });

  test("asks the model exactly once", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse(NAMED);
    expect(server?.received).toHaveLength(1);
  });

  test("sends the same instructions for two companies, with no company's name in them", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse(NAMED);
    await analyse(DESCRIBED);
    const [first, second] = [bodySent(0).instructions, bodySent(1).instructions];
    expect(first).toBeTruthy();
    expect(first).toBe(second);
    expect(first).not.toContain(NAMED.name);
    expect(first).not.toContain(DESCRIBED.name);
  });

  test("the instructions are the prompt file, byte for byte", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse(NAMED);
    const prompt = readFileSync(
      new URL("../../src/agent/prompts/company-analysis.md", import.meta.url),
      "utf8",
    );
    expect(bodySent().instructions).toBe(prompt);
  });

  test("the instructions ask for the six facts, and not for a confidence", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse(NAMED);
    const instructions = bodySent().instructions ?? "";
    for (const fact of Object.keys(FACTS)) expect(instructions).toContain(`\`${fact}\``);
    expect(instructions).not.toContain("`confidence`");
  });

  test("the input holds the name, and no description when none was given", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse(NAMED);
    expect(bodySent().input).toContain(NAMED.name);
    expect(bodySent().input).not.toContain("description");
  });

  test("the input holds the description when one was given", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse(DESCRIBED);
    expect(bodySent().input).toContain(DESCRIBED.name);
    expect(bodySent().input).toContain(DESCRIBED.description);
  });

  test("a description with no name sends no name line", async () => {
    const { analyse } = await analysisAgainst(answering(JSON.stringify(FACTS)));
    await analyse({ name: "", description: DESCRIBED.description });
    expect(bodySent().input).toContain(DESCRIBED.description);
    expect(bodySent().input).not.toContain("name");
  });
});

describe("an answer that does not fit fails the analysis, naming what did not fit", () => {
  test.each([
    ["text that is not JSON", "These are the facts: igaming.", "JSON"],
    ["JSON missing a field", JSON.stringify({ ...FACTS, vertical: undefined }), "vertical"],
    [
      "a value outside a field's set",
      JSON.stringify({ ...FACTS, supportMotion: "busy" }),
      "supportMotion",
    ],
    ["a vertical of unknown", JSON.stringify({ ...FACTS, vertical: "unknown" }), "vertical"],
    [
      "a company type of unknown",
      JSON.stringify({ ...FACTS, companyType: "unknown" }),
      "companyType",
    ],
    [
      "a support motion of unknown",
      JSON.stringify({ ...FACTS, supportMotion: "unknown" }),
      "supportMotion",
    ],
    [
      "a KYC intensity of unknown",
      JSON.stringify({ ...FACTS, kycAmlIntensity: "unknown" }),
      "kycAmlIntensity",
    ],
    [
      "an empty region list",
      JSON.stringify({ ...FACTS, operatingRegions: [] }),
      "operatingRegions",
    ],
    ["a confidence of its own", JSON.stringify({ ...FACTS, confidence: 0.5 }), "confidence"],
  ])("%s", async (_case, answer, named) => {
    const { analyse } = await analysisAgainst(answering(answer));
    const failure = await failureOf(analyse(NAMED));
    expect(failure).toBeInstanceOf(CompanyAnswerMisfitError);
    expect(failure.message).toContain(named);
  });
});

describe("the model call", () => {
  test("a model that fails after the requester's retries fails the analysis, carrying the attempts", async () => {
    const { analyse } = await analysisAgainst(UNAVAILABLE);
    const failure = (await failureOf(analyse(NAMED))) as RequestBudgetSpentError;
    expect(failure).toBeInstanceOf(RequestBudgetSpentError);
    expect(failure.attempts).toHaveLength(3);
  });

  test("goes through the handler: the call is in the request log, the tally and before the alerter", async () => {
    const { analyse, records } = await analysisAgainst(
      UNAVAILABLE,
      answering(JSON.stringify(FACTS)),
    );
    await analyse(NAMED);
    const { logger, tally, alerts }: HandlerAndItsRecords = records;
    expect(readFileSync(logger.filePath, "utf8")).toContain(NAMED.name);
    expect(tally.figuresFor("openai", "gpt-5.5").calls).toBe(2);
    expect(alerts.delivered).toHaveLength(1);
  });
});
