import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { createHelperMock } from "../../src/helper-mock/helper-mock.ts";
import {
  type HelperStub,
  StubScenario,
  startHelperServer,
  startHelperStub,
} from "../../src/helper-stub/helper-stub.ts";
import { TSX } from "../support/run-cli.ts";

const HINT_FIELDS = [
  "vertical",
  "companyType",
  "operatingRegions",
  "supportMotion",
  "isCryptoRelated",
  "kycAmlIntensity",
  "confidence",
];
// as-specified draws twice per request: first whether to fail, then whether to be slow.
const NEITHER = [0.9, 0.9];
const FAIL = [0.01, 0.9];
const SLOW = [0.9, 0.01, 0];
// On a loaded machine a test that ran a program failed a 5-second limit while doing nothing
// wrong (vitest.config.ts), so this limit is far above that, and under the test's own 30 seconds.
const LONGEST_RUN_MS = 20_000;
const QUICK_SLOW_RANGE = { slowestMs: 200, quickestSlowMs: 200 };

let stub: HelperStub | undefined;

afterEach(async () => {
  await stub?.close();
  stub = undefined;
});

function drawing(...draws: number[]): () => number {
  let drawn = 0;
  return () => draws[drawn++ % draws.length] ?? 0;
}

async function stubPlaying(scenario: StubScenario, draws: number[] = NEITHER) {
  stub = await startHelperStub(scenario, { random: drawing(...draws), ...QUICK_SLOW_RANGE });
  return stub;
}

function post(url: string, body: string, headers: Record<string, string> = {}) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  });
}

function ask(url: string, name: string) {
  return post(url, JSON.stringify({ name }));
}

describe("the stand-in's answers", () => {
  test("a valid request under high-confidence gets 200 and every field of the brief's shape", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    const answer = await ask(url, "Big Bet Sports");
    expect(answer.status).toBe(200);
    expect(Object.keys(await answer.json()).sort()).toEqual([...HINT_FIELDS].sort());
  });

  test("high-confidence and low-confidence differ in confidence as named", async () => {
    const high = await (
      await ask((await stubPlaying(StubScenario.HighConfidence)).url, "Anyone")
    ).json();
    await stub?.close();
    const low = await (
      await ask((await stubPlaying(StubScenario.LowConfidence)).url, "Anyone")
    ).json();
    expect(high.confidence).toBe(0.85);
    expect(low.confidence).toBe(0.15);
  });

  test("a company from the brief gets its own answer, with high confidence", async () => {
    const { url } = await stubPlaying(StubScenario.AsSpecified);
    const hints = await (await ask(url, "ApexPay Gaming")).json();
    expect(hints).toMatchObject({ isCryptoRelated: true, supportMotion: "mixed" });
    expect(hints.confidence).toBeGreaterThan(0.5);
  });

  test("an unknown company gets the low-confidence answer", async () => {
    const { url } = await stubPlaying(StubScenario.AsSpecified);
    const hints = await (await ask(url, "Nobody Has Heard Of Us")).json();
    expect(hints.confidence).toBeLessThan(0.5);
  });

  test("always-unavailable answers 503 every time", async () => {
    const { url } = await stubPlaying(StubScenario.AlwaysUnavailable);
    const statuses = [await ask(url, "Big Bet Sports"), await ask(url, "Big Bet Sports")].map(
      (answer) => answer.status,
    );
    expect(statuses).toEqual([503, 503]);
  });

  test("echoes the request's id", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    const answer = await post(url, '{"name":"x"}', { "X-Request-Id": "abc-123" });
    expect(answer.headers.get("x-request-id")).toBe("abc-123");
  });
});

describe("as-specified, with the draws supplied", () => {
  test("a draw that says fail gives 503", async () => {
    const { url } = await stubPlaying(StubScenario.AsSpecified, FAIL);
    expect((await ask(url, "Big Bet Sports")).status).toBe(503);
  });

  test("a draw that says slow delays a 200", async () => {
    const { url } = await stubPlaying(StubScenario.AsSpecified, SLOW);
    const started = Date.now();
    const answer = await ask(url, "Big Bet Sports");
    expect(answer.status).toBe(200);
    expect(Date.now() - started).toBeGreaterThanOrEqual(190);
  });

  test("a draw that says neither answers 200 at once", async () => {
    const { url } = await stubPlaying(StubScenario.AsSpecified, NEITHER);
    const started = Date.now();
    expect((await ask(url, "Big Bet Sports")).status).toBe(200);
    expect(Date.now() - started).toBeLessThan(150);
  });
});

describe("what the stand-in refuses, as the real endpoint does", () => {
  test("a body with no name gets 400", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    expect((await post(url, "{}")).status).toBe(400);
  });

  test("an empty name gets 400", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    expect((await post(url, '{"name":""}')).status).toBe(400);
  });

  test("a name of nothing but spaces gets 400", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    expect((await post(url, '{"name":"   "}')).status).toBe(400);
  });

  test("a body that is not JSON gets 400", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    const answer = await post(url, '{"name": ');
    expect(answer.status).toBe(400);
    expect(await answer.text()).toBe("Malformed JSON in request body");
  });

  test("a GET gets 404", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    expect((await fetch(url)).status).toBe(404);
  });

  test("another path gets 404", async () => {
    const { url } = await stubPlaying(StubScenario.HighConfidence);
    expect((await post(new URL("/elsewhere", url).href, '{"name":"x"}')).status).toBe(404);
  });
});

describe("closing the stand-in while a slow answer is still waiting", () => {
  // The answer is an hour away. The program either ends at once or outlives the test's limit.
  test("leaves nothing behind to keep the program from ending", async () => {
    // Stopped at the limit, so a program that fails to end is not left running for the hour.
    const program = spawn(
      TSX,
      [fileURLToPath(new URL("abandon-a-slow-answer.ts", import.meta.url))],
      { timeout: LONGEST_RUN_MS },
    );
    const exitCode = await new Promise((resolve) => program.on("close", resolve));
    expect(exitCode).toBe(0);
  });
});

describe("the server under the modelled scenario", () => {
  const MODELLED_FACTS = { vertical: "other" };
  // The mock's draws: not refused, not held, and the confidence.
  const ANSWERED_WITH_HALF_CONFIDENCE = [0.9, 0.9, 0.5];

  async function modelledServer() {
    const mock = createHelperMock({
      analyse: async () => MODELLED_FACTS,
      random: drawing(...ANSWERED_WITH_HALF_CONFIDENCE),
      secretsToHide: [],
    });
    stub = await startHelperServer(mock);
    return stub;
  }

  test("a body with a description and no name is accepted, and answered when worked out", async () => {
    const { url } = await modelledServer();
    const answer = await post(url, '{"description":"Sells odds feeds."}');
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ ...MODELLED_FACTS, confidence: 0.5 });
  });

  test("a body with neither a name nor a description gets 400", async () => {
    const { url } = await modelledServer();
    expect((await post(url, '{"description":"  "}')).status).toBe(400);
  });

  test("a body that is not JSON gets 400, a GET and another path 404, as in every scenario", async () => {
    const { url } = await modelledServer();
    expect((await post(url, '{"name": ')).status).toBe(400);
    expect((await fetch(url)).status).toBe(404);
    expect((await post(new URL("/elsewhere", url).href, '{"name":"x"}')).status).toBe(404);
  });
});
