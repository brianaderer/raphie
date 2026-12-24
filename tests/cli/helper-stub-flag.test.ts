import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { LocalServer, replyWith, replyWithEvents } from "../support/local-server.ts";
import { eventsOfAnAnswer } from "../support/openai-stream.ts";
import { runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

let logFolder: string;
let elsewhere: LocalServer | undefined;
let model: LocalServer | undefined;

beforeEach(() => {
  logFolder = createScratchFolder("stub-flag");
});

afterEach(async () => {
  await elsewhere?.close();
  await model?.close();
  elsewhere = undefined;
  model = undefined;
  removeScratchFolder(logFolder);
});

function run(commandLine: string[], environment: Record<string, string> = {}) {
  return runCli(commandLine, { environment: { LOG_DIRECTORY: logFolder, ...environment } });
}

describe("the --helper-stub flag", () => {
  test("given bare before a command, leaves the command to run", async () => {
    // show-log draws no answer from the stand-in, so nothing here is left to chance.
    const result = await run(["--helper-stub", "show-log", "no-such-file.log"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("There is no log at no-such-file.log");
  });

  test("with a scenario and no URL given, test-endpoint gets hints from the stand-in and says so", async () => {
    const result = await run([
      "--helper-stub",
      "high-confidence",
      "test-endpoint",
      "--body",
      '{"name":"Big Bet Sports"}',
    ]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("stand-in");
    expect(result.stdout).toContain("Status: 200");
    expect(result.stdout).toContain('"confidence": 0.85');
  });

  test("written with an equals sign, it works the same", async () => {
    const result = await run([
      "--helper-stub=low-confidence",
      "test-endpoint",
      "--body",
      '{"name":"x"}',
    ]);
    expect(result.stdout).toContain('"confidence": 0.15');
  });

  test("wins over a HELPER_URL that points elsewhere, and nothing is sent there", async () => {
    elsewhere = await LocalServer.answering(replyWith(200, { from: "elsewhere" }));
    const result = await run(
      ["--helper-stub", "high-confidence", "test-endpoint", "--body", '{"name":"x"}'],
      {
        HELPER_URL: elsewhere.url,
      },
    );
    expect(result.stdout).toContain('"confidence": 0.85');
    expect(elsewhere.received).toHaveLength(0);
  });

  test("does not claim the stand-in is answering when another URL is given", async () => {
    elsewhere = await LocalServer.answering(replyWith(200, { from: "elsewhere" }));
    const result = await run([
      "--helper-stub",
      "high-confidence",
      "test-endpoint",
      elsewhere.url,
      "--body",
      "{}",
    ]);
    expect(result.stdout).toContain('"from": "elsewhere"');
    expect(result.stdout).not.toContain("stand-in");
  });

  test("an unknown scenario is refused with exit 2, naming the flag and the scenarios", async () => {
    const result = await run(["--helper-stub=sideways", "test-endpoint"]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("--helper-stub");
    expect(result.stderr).toContain("always-unavailable");
  });

  test("always-unavailable makes test-endpoint fail as the real endpoint does today", async () => {
    const result = await run(
      ["--helper-stub=always-unavailable", "test-endpoint", "--body", '{"name":"x"}'],
      {
        HELPER_FIRST_BACKOFF_MS: "5",
      },
    );
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("No usable answer after 3 attempt(s)");
  });
});

describe("the HELPER_STUB variable", () => {
  const BODY = ["test-endpoint", "--body", '{"name":"Big Bet Sports"}'];

  test("naming a scenario, with no flag: test-endpoint gets hints from the stand-in and says so", async () => {
    const result = await run(BODY, { HELPER_STUB: "high-confidence" });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(
      'The helper\'s stand-in is answering, playing "high-confidence".',
    );
    expect(result.stdout).toContain('"confidence": 0.85');
  });

  test("wins over a HELPER_URL that points elsewhere, and nothing is sent there", async () => {
    elsewhere = await LocalServer.answering(replyWith(200, { from: "elsewhere" }));
    const result = await run(BODY, { HELPER_STUB: "low-confidence", HELPER_URL: elsewhere.url });
    expect(result.stdout).toContain('"confidence": 0.15');
    expect(elsewhere.received).toHaveLength(0);
  });

  test("loses to the flag for one run", async () => {
    const result = await run(["--helper-stub=low-confidence", ...BODY], {
      HELPER_STUB: "high-confidence",
    });
    expect(result.stdout).toContain('playing "low-confidence"');
    expect(result.stdout).toContain('"confidence": 0.15');
  });

  test("set to something that is no scenario is refused with exit 2, naming the variable and the scenarios", async () => {
    const result = await run(BODY, { HELPER_STUB: "sideways" });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain('HELPER_STUB is set to "sideways"');
    expect(result.stderr).toContain(
      "as-specified, always-unavailable, high-confidence, low-confidence, modelled",
    );
  });

  test("starts nothing for a command that does not ask the helper", async () => {
    // The modelled stand-in needs the key before it starts; show-log must not be stopped for it.
    const result = await run(["show-log", "no-such-file.log"], { HELPER_STUB: "modelled" });
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("There is no log at no-such-file.log");
  });
});

describe("--helper-stub modelled", () => {
  const KEY = "test-key-that-must-not-be-shown";
  const FACTS = {
    vertical: "igaming",
    companyType: "affiliate",
    operatingRegions: ["GB"],
    supportMotion: "high_volume",
    isCryptoRelated: false,
    kycAmlIntensity: "low",
  };
  // The mock's chance stays real here; its holds are made too short to slow the test.
  const SHORT_HOLDS = { HELPER_MOCK_SHORTEST_HOLD_MS: "1", HELPER_MOCK_LONGEST_HOLD_MS: "2" };

  async function modelled(environment: Record<string, string>) {
    return run(["--helper-stub", "modelled", "test-endpoint", "--body", '{"name":"x"}'], {
      HELPER_FIRST_BACKOFF_MS: "5",
      ...SHORT_HOLDS,
      ...environment,
    });
  }

  test("test-endpoint prints a 200 with the facts the model gave and a drawn confidence, and says the stand-in answered", async () => {
    model = await LocalServer.answering(
      replyWithEvents(eventsOfAnAnswer("m", [JSON.stringify(FACTS)])),
    );
    const result = await modelled({ OPENAI_API_KEY: KEY, OPENAI_BASE_URL: model.url });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('stand-in is answering, playing "modelled"');
    expect(result.stdout).toContain("Status: 200");
    expect(result.stdout).toContain('"companyType": "affiliate"');
    expect(result.stdout).toMatch(/"confidence": (0|1|0\.\d{1,2})\b/);
    expect(model.received.length).toBeGreaterThanOrEqual(1);
  });

  test("with no key set, stops with exit 2 and names OPENAI_API_KEY", async () => {
    const result = await modelled({});
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("OPENAI_API_KEY");
    expect(result.stdout).not.toContain("Sending POST");
  });

  test("with the shortest hold set above the longest, stops with exit 2 and names both settings", async () => {
    model = await LocalServer.answering(replyWith(200, {}));
    const result = await modelled({
      OPENAI_API_KEY: KEY,
      OPENAI_BASE_URL: model.url,
      HELPER_MOCK_SHORTEST_HOLD_MS: "3",
    });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toMatch(/HELPER_MOCK_SHORTEST_HOLD_MS.*HELPER_MOCK_LONGEST_HOLD_MS/);
    expect(result.stdout).not.toContain("Sending POST");
  });

  test("the usage lists the scenario", async () => {
    const result = await run(["help"]);
    expect(result.stdout).toContain("modelled");
  });
});

describe("with no flag, no HELPER_STUB and no HELPER_URL", () => {
  const NOTHING_NAMES_THE_HELPER = { HELPER_URL: "", HELPER_FIRST_BACKOFF_MS: "5" };
  const SHORT_HOLDS = { HELPER_MOCK_SHORTEST_HOLD_MS: "1", HELPER_MOCK_LONGEST_HOLD_MS: "2" };
  const BODY = ["test-endpoint", "--body", '{"name":"x"}'];

  test("test-endpoint is answered by the stand-in in the modelled scenario, and says so", async () => {
    const facts = {
      vertical: "igaming",
      companyType: "affiliate",
      operatingRegions: ["GB"],
      supportMotion: "high_volume",
      isCryptoRelated: false,
      kycAmlIntensity: "low",
    };
    model = await LocalServer.answering(
      replyWithEvents(eventsOfAnAnswer("m", [JSON.stringify(facts)])),
    );
    const result = await run(BODY, {
      ...NOTHING_NAMES_THE_HELPER,
      ...SHORT_HOLDS,
      OPENAI_API_KEY: "test-key-that-must-not-be-shown",
      OPENAI_BASE_URL: model.url,
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('stand-in is answering, playing "modelled"');
    expect(result.stdout).toContain("Sending POST http://127.0.0.1:");
    expect(result.stdout).toContain('"companyType": "affiliate"');
  });

  test("the modelled stand-in needs the key: without one, exit 2 naming OPENAI_API_KEY, and nothing is sent", async () => {
    const result = await run(BODY, NOTHING_NAMES_THE_HELPER);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("OPENAI_API_KEY");
    expect(result.stdout).not.toContain("Sending POST");
  });

  test("a command that does not ask the helper starts no stand-in and needs no key", async () => {
    const result = await run(["show-log", "no-such-file.log"], NOTHING_NAMES_THE_HELPER);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("There is no log at no-such-file.log");
  });
});

describe("without the flag", () => {
  test("test-endpoint with no URL goes to HELPER_URL", async () => {
    elsewhere = await LocalServer.answering(replyWith(200, { from: "elsewhere" }));
    const result = await run(["test-endpoint", "--body", '{"name":"x"}'], {
      HELPER_URL: elsewhere.url,
    });
    expect(result.stdout).toContain('"from": "elsewhere"');
    expect(result.stdout).not.toContain("stand-in");
  });

  test("a HELPER_URL that is not a URL is refused with exit 2, naming the variable", async () => {
    const result = await run(["test-endpoint", "--body", '{"name":"x"}'], {
      HELPER_URL: "not a url",
    });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("HELPER_URL");
  });
});
