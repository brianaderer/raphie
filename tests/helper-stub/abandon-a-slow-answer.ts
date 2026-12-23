// Run as a program of its own by helper-stub.test.ts: only a whole process can show whether
// anything is left behind that keeps it from ending.
import { StubScenario, startHelperStub } from "../../src/helper-stub/helper-stub.ts";

const AN_HOUR_MS = 3_600_000;
const FAIL_NO_SLOW_YES = [0.9, 0.01, 0];
let drawn = 0;

const stub = await startHelperStub(StubScenario.AsSpecified, {
  random: () => FAIL_NO_SLOW_YES[drawn++ % FAIL_NO_SLOW_YES.length] ?? 0,
  quickestSlowMs: AN_HOUR_MS,
  slowestMs: AN_HOUR_MS,
});
const givenUp = new AbortController();
const asked = fetch(stub.url, {
  method: "POST",
  body: '{"name":"Anyone"}',
  signal: givenUp.signal,
});
setTimeout(() => givenUp.abort(), 200);
await asked.catch(() => undefined);
await stub.close();
console.log("closed");
