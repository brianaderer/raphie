import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { analyseCompany } from "../../src/agent/company-analysis.ts";
import { createHelperMock, type HelperMockParts } from "../../src/helper-mock/helper-mock.ts";
import { type HelperStub, startHelperServer } from "../../src/helper-stub/helper-stub.ts";
import { LocalServer, replyAfter, replyWith, replyWithEvents } from "../support/local-server.ts";
import { handlerAgainst, TEST_KEY } from "../support/model-handler.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";

const FACTS = {
  vertical: "igaming",
  companyType: "operator",
  operatingRegions: ["US"],
  supportMotion: "high_volume",
  isCryptoRelated: false,
  kycAmlIntensity: "high",
};
const ANSWER = replyWithEvents(eventsOfAnAnswer("m", [JSON.stringify(FACTS)]));
const NOT_FACTS = replyWithEvents(eventsOfAnAnswer("m", ["I cannot say."]));
const UNAVAILABLE = replyWith(503, { error: { message: "overloaded" } });
// The provider's own answer to a wrong key names the key it was given.
const KEY_REFUSED = replyWith(401, {
  error: { message: `Incorrect API key provided: ${TEST_KEY}` },
});
// The mock draws, in order: whether to refuse, whether to hold, for how long when it holds, and
// the confidence when it answers 200.
const CONFIDENCE_DRAW = 0.736;
const CONFIDENCE_DRAWN = 0.74;
const NEITHER = [0.9, 0.9, CONFIDENCE_DRAW];
const REFUSE = [0.01];
const HOLD = [0.9, 0.01, 0, CONFIDENCE_DRAW];
const SHORT_HOLD_MS = 150;
// Longer than a program takes to start and end, so a wait left running is seen as a late end.
const LONG_HOLD_MS = 8_000;
const TEST_LIMIT_MS = 2 * LONG_HOLD_MS;
const TSX = fileURLToPath(new URL("../../node_modules/.bin/tsx", import.meta.url));
const ABANDONING_PROGRAM = fileURLToPath(
  new URL("../support/held-answer-abandoned.ts", import.meta.url),
);
const ROOM_FOR_THE_MACHINE_MS = 120;

let logFolder: string;
let model: LocalServer | undefined;
let helper: HelperStub | undefined;

beforeEach(() => {
  logFolder = mkdtempSync(join(tmpdir(), "raphie-helper-mock-"));
});

afterEach(async () => {
  await helper?.close();
  await model?.close();
  helper = undefined;
  model = undefined;
  rmSync(logFolder, { recursive: true });
});

/** A source of random numbers that gives the draws in turn, and counts how many were taken. */
function drawing(...draws: number[]) {
  const source = Object.assign(() => draws[source.taken++ % draws.length] ?? 0, { taken: 0 });
  return source;
}

type Draws = { draws: number[]; holdMs?: number };
let random: ReturnType<typeof drawing>;

/** The mock, with its analysis asking a local model server that gives the replies in turn. */
async function mockAgainst(
  { draws, holdMs = SHORT_HOLD_MS }: Draws,
  ...replies: Parameters<typeof LocalServer.answering>
) {
  model = await LocalServer.answering(...replies);
  const { handler } = handlerAgainst(model, logFolder);
  random = drawing(...draws);
  const parts: HelperMockParts = {
    analyse: (company) => analyseCompany(company, { handler }),
    random,
    holdRange: { shortestMs: holdMs, longestMs: holdMs },
    secretsToHide: [TEST_KEY],
  };
  helper = await startHelperServer(createHelperMock(parts));
  return helper.url;
}

function ask(url: string, signal?: AbortSignal) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Northwind Wagers" }),
    signal,
  });
}

async function timed<Result>(work: () => Promise<Result>) {
  const started = Date.now();
  const result = await work();
  return { result, tookMs: Date.now() - started };
}

describe("the helper mock's draws", () => {
  test("a source that says refuse gives the 503 at once, and the model is not asked", async () => {
    const url = await mockAgainst({ draws: REFUSE }, ANSWER);
    const answer = await ask(url);
    expect(answer.status).toBe(503);
    expect(await answer.json()).toEqual({
      error: "Failed to analyze company go-to-market hints",
      message: "API service temporarily unavailable",
    });
    expect(model?.received).toHaveLength(0);
  });

  test("a refused request draws no confidence", async () => {
    const url = await mockAgainst({ draws: REFUSE }, ANSWER);
    await ask(url);
    expect(random.taken).toBe(1);
  });

  test("a source that says neither gives 200 with the model's facts, unheld", async () => {
    const url = await mockAgainst({ draws: NEITHER, holdMs: LONG_HOLD_MS }, ANSWER);
    const { result, tookMs } = await timed(() => ask(url));
    expect(result.status).toBe(200);
    expect(tookMs).toBeLessThan(LONG_HOLD_MS);
  });

  test("the 200 body is the six facts and the drawn confidence, rounded to two places", async () => {
    const url = await mockAgainst({ draws: NEITHER }, ANSWER);
    const answer = await ask(url);
    expect(await answer.json()).toEqual({ ...FACTS, confidence: CONFIDENCE_DRAWN });
  });

  test("two draws give two confidences for the same model answer", async () => {
    const url = await mockAgainst({ draws: [0.9, 0.9, 0.2, 0.9, 0.9, 0.8] }, ANSWER, ANSWER);
    const first = await (await ask(url)).json();
    const second = await (await ask(url)).json();
    expect([first.confidence, second.confidence]).toEqual([0.2, 0.8]);
  });

  test("a source that says hold answers no sooner than the drawn time after arrival", async () => {
    const url = await mockAgainst({ draws: HOLD }, ANSWER);
    const { result, tookMs } = await timed(() => ask(url));
    expect(result.status).toBe(200);
    expect(tookMs).toBeGreaterThanOrEqual(SHORT_HOLD_MS - 5);
  });

  test("a hold shorter than the model's time adds nothing to it", async () => {
    const modelMs = 3 * SHORT_HOLD_MS;
    const url = await mockAgainst({ draws: HOLD }, replyAfter(modelMs, ANSWER));
    const { result, tookMs } = await timed(() => ask(url));
    expect(result.status).toBe(200);
    expect(tookMs).toBeGreaterThanOrEqual(modelMs - 5);
    expect(tookMs).toBeLessThan(modelMs + ROOM_FOR_THE_MACHINE_MS);
  });
});

describe("a failed analysis", () => {
  test("a model that fails gives the 503 whose message begins 'LLM API request failed:'", async () => {
    const url = await mockAgainst({ draws: NEITHER }, UNAVAILABLE);
    const answer = await ask(url);
    expect(answer.status).toBe(503);
    const body = await answer.json();
    expect(body.error).toBe("Failed to analyze company go-to-market hints");
    expect(body.message).toMatch(/^LLM API request failed: /);
    expect(body.message).toContain("overloaded");
  });

  test("the key's value is not in the 503, even when the provider's answer names it", async () => {
    const url = await mockAgainst({ draws: NEITHER }, KEY_REFUSED);
    const answer = await ask(url);
    const text = await answer.text();
    expect(answer.status).toBe(503);
    expect(text).toContain("Incorrect API key provided");
    expect(text).not.toContain(TEST_KEY);
  });

  test("an answer that is not the six facts gives the 503 that says so", async () => {
    const url = await mockAgainst({ draws: NEITHER }, NOT_FACTS);
    const answer = await ask(url);
    expect(answer.status).toBe(503);
    expect((await answer.json()).message).toMatch(/not valid hints.*JSON/);
  });
});

describe("a mock given a hold whose shortest is above its longest", () => {
  test("is not made, and the refusal names both settings", () => {
    const create = () =>
      createHelperMock({
        analyse: async () => ({}),
        holdRange: { shortestMs: LONG_HOLD_MS, longestMs: SHORT_HOLD_MS },
        secretsToHide: [],
      });
    expect(create).toThrow(/HELPER_MOCK_SHORTEST_HOLD_MS.*HELPER_MOCK_LONGEST_HOLD_MS/);
  });
});

/** Runs the abandoned-answer program and says how long it took to end. */
function msToEndAfterAbandoning(modelMs: number): Promise<number> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(TSX, [ABANDONING_PROGRAM, String(modelMs), String(LONG_HOLD_MS)], {
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("close", () => resolve(Date.now() - started));
  });
}

describe("a held answer whose asker has gone", () => {
  test("ends its wait, so the program can end at once", { timeout: TEST_LIMIT_MS }, async () => {
    expect(await msToEndAfterAbandoning(0)).toBeLessThan(LONG_HOLD_MS);
  });

  test("is not started when the asker went while the model was still answering", {
    timeout: TEST_LIMIT_MS,
  }, async () => {
    expect(await msToEndAfterAbandoning(2 * ROOM_FOR_THE_MACHINE_MS)).toBeLessThan(LONG_HOLD_MS);
  });
});
