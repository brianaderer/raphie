import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyseCompany } from "../../src/agent/company-analysis.ts";
import { createHelperMock } from "../../src/helper-mock/helper-mock.ts";
import { startHelperServer } from "../../src/helper-stub/helper-stub.ts";
import { LocalServer, replyAfter, replyWithEvents } from "./local-server.ts";
import { handlerAgainst } from "./model-handler.ts";
import { eventsOfAnAnswer } from "./openai-stream.ts";

/**
 * Run as a program of its own by tests/helper-mock/helper-mock.test.ts: asks the helper mock,
 * which draws a long hold, gives up before the answer is sent, and closes everything. A program
 * whose wait outlived its asker would not end until the hold had run out.
 *
 * Arguments: how long the model takes to answer, and how long the hold is, in milliseconds.
 */

const HINTS = {
  vertical: "igaming",
  companyType: "operator",
  operatingRegions: ["US"],
  supportMotion: "high_volume",
  isCryptoRelated: false,
  kycAmlIntensity: "high",
  confidence: 0.95,
};
const HOLD = [0.9, 0.01, 0];
const ASKER_PATIENCE_MS = 120;

const [modelMs, holdMs] = process.argv.slice(2).map(Number) as [number, number];
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let drawn = 0;

const model = await LocalServer.answering(
  replyAfter(modelMs, replyWithEvents(eventsOfAnAnswer("m", [JSON.stringify(HINTS)]))),
);
const { handler } = handlerAgainst(model, mkdtempSync(join(tmpdir(), "raphie-held-answer-")));
const helper = await startHelperServer(
  createHelperMock({
    analyse: (company) => analyseCompany(company, { handler }),
    random: () => HOLD[drawn++ % HOLD.length] ?? 0,
    holdRange: { shortestMs: holdMs, longestMs: holdMs },
    secretsToHide: [],
  }),
);
const asker = new AbortController();
const asking = fetch(helper.url, {
  method: "POST",
  body: JSON.stringify({ name: "Northwind Wagers" }),
  signal: asker.signal,
}).catch(() => undefined);
await pause(ASKER_PATIENCE_MS);
asker.abort();
await asking;
await pause(modelMs + ASKER_PATIENCE_MS);
await helper.close();
await model.close();
