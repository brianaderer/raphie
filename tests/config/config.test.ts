import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  checkedHoldRange,
  InvalidSettingError,
  loadEnvironmentFile,
  MalformedSecretError,
  MissingSettingError,
  readHelperMockHoldRange,
  readHelperStubScenario,
  readOpenAiBaseUrl,
  readOpenAiKey,
  readOpenAiPromptCaching,
  readSettings,
} from "../../src/config/config.ts";
import { SHORTEST_SECRET } from "../../src/logger/secrets.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const NOTHING_SET = {};

describe("the requester's limits", () => {
  test("have their defaults when nothing is set", () => {
    expect(readSettings(NOTHING_SET).requestPolicy).toEqual({
      attemptTimeoutMs: 20_000,
      maxAttempts: 3,
      totalBudgetMs: 60_000,
      firstBackoffMs: 500,
    });
  });

  test.each([
    ["HELPER_ATTEMPT_TIMEOUT_MS", "attemptTimeoutMs"],
    ["HELPER_MAX_ATTEMPTS", "maxAttempts"],
    ["HELPER_TOTAL_BUDGET_MS", "totalBudgetMs"],
    ["HELPER_FIRST_BACKOFF_MS", "firstBackoffMs"],
  ] as const)("%s sets its limit", (variable, limit) => {
    expect(readSettings({ [variable]: "1234" }).requestPolicy[limit]).toBe(1234);
  });

  test.each(["0", "-5", "1.5", "seven", "", "12abc"])(
    "a value of %j is refused, naming the variable",
    (value) => {
      const read = () => readSettings({ HELPER_MAX_ATTEMPTS: value });
      expect(read).toThrow(InvalidSettingError);
      expect(read).toThrow(/HELPER_MAX_ATTEMPTS/);
    },
  );
});

describe("the log's settings", () => {
  test("default to the logs folder and the debug level", () => {
    expect(readSettings(NOTHING_SET).log).toMatchObject({ directory: "logs", leastLevel: "debug" });
  });

  test("are read from their variables", () => {
    const settings = readSettings({ LOG_DIRECTORY: "/tmp/elsewhere", LOG_LEVEL: "warn" });
    expect(settings.log).toMatchObject({ directory: "/tmp/elsewhere", leastLevel: "warn" });
  });

  test("refuse a level that is not one of the six, naming the variable", () => {
    expect(() => readSettings({ LOG_LEVEL: "loud" })).toThrow(/LOG_LEVEL/);
  });
});

describe("the database's settings", () => {
  test("with nothing set, name the embedded Postgres in the project's data folder", () => {
    expect(readSettings(NOTHING_SET).database).toEqual({
      embedded: { directory: "data/postgres", port: 54329 },
    });
  });

  test("read the embedded Postgres's folder and port from their variables", () => {
    const settings = readSettings({ DATABASE_DIRECTORY: "/tmp/pg", DATABASE_PORT: "6000" });
    expect(settings.database.embedded).toEqual({ directory: "/tmp/pg", port: 6000 });
  });

  test("carry DATABASE_URL when it is set, for a Postgres run elsewhere", () => {
    const url = "postgres://someone@db.example.com:5432/raphie";
    expect(readSettings({ DATABASE_URL: url }).database.url).toBe(url);
  });

  test("refuse a DATABASE_URL that is not a URL, naming the variable", () => {
    expect(() => readSettings({ DATABASE_URL: "not a url" })).toThrow(/DATABASE_URL/);
  });

  test("never show a refused DATABASE_URL, which may hold a password", () => {
    const read = () =>
      readSettings({ DATABASE_URL: "postgres://me:a-secret@db:not-a-port/raphie" });
    expect(read).toThrow(InvalidSettingError);
    expect(read).not.toThrow(/a-secret/);
  });

  test("refuse a port that is not a whole number, naming the variable", () => {
    expect(() => readSettings({ DATABASE_PORT: "five" })).toThrow(/DATABASE_PORT/);
  });
});

describe("a DATABASE_URL that carries a name and password", () => {
  const WITH_A_PASSWORD = "postgres://someone:a-database-password@db.example.com:5432/raphie";

  test("is accepted, since that is how a database is reached", () => {
    expect(readSettings({ DATABASE_URL: WITH_A_PASSWORD }).database.url).toBe(WITH_A_PASSWORD);
  });

  test("puts its password among the values the log hides", () => {
    const { secretValues } = readSettings({ DATABASE_URL: WITH_A_PASSWORD }).log;
    expect(secretValues).toContain("a-database-password");
  });

  test("puts the whole address among the values the log hides", () => {
    const { secretValues } = readSettings({ DATABASE_URL: WITH_A_PASSWORD }).log;
    expect(secretValues).toContain(WITH_A_PASSWORD);
  });

  test("puts its password among them as written in the address and as it reads decoded", () => {
    const url = "postgres://someone:pass%40word-for-the-db@db.example.com/raphie";
    const { secretValues } = readSettings({ DATABASE_URL: url }).log;
    expect(secretValues).toEqual(
      expect.arrayContaining(["pass%40word-for-the-db", "pass@word-for-the-db"]),
    );
  });

  test("when refused, is named and not repeated", () => {
    let message = "";
    try {
      readSettings({ DATABASE_URL: "postgres://someone:a-database-password@db:no-port/raphie" });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("a-database-password");
    expect(message).not.toContain("someone");
  });

  test("does not let HELPER_URL carry one", () => {
    const read = () =>
      readSettings({
        DATABASE_URL: WITH_A_PASSWORD,
        HELPER_URL: "https://someone:hunter2hunter2@example.com/x",
      });
    expect(read).toThrow(MalformedSecretError);
    expect(read).toThrow(/HELPER_URL/);
  });

  test("does not let OPENAI_BASE_URL carry one", () => {
    const read = () =>
      readOpenAiBaseUrl({
        DATABASE_URL: WITH_A_PASSWORD,
        OPENAI_BASE_URL: "https://someone:hunter2hunter2@example.com/v1",
      });
    expect(read).toThrow(MalformedSecretError);
  });
});

describe("the OpenAI key", () => {
  test("is not needed to read the other settings", () => {
    expect(() => readSettings(NOTHING_SET)).not.toThrow();
  });

  test("is returned when it is set", () => {
    expect(readOpenAiKey({ OPENAI_API_KEY: "a-key-for-this-test" })).toBe("a-key-for-this-test");
  });

  test.each([undefined, "", "   "])(
    "set to %j raises an error naming the variable and the file",
    (value) => {
      const read = () => readOpenAiKey({ OPENAI_API_KEY: value });
      expect(read).toThrow(MissingSettingError);
      expect(read).toThrow(/OPENAI_API_KEY/);
      expect(read).toThrow(/\.env/);
    },
  );
});

describe("OpenAI's prompt caching switch", () => {
  test.each([
    [undefined, true],
    ["", true],
    ["on", true],
    ["off", false],
  ])("set to %j is %s", (value, isOn) => {
    expect(readOpenAiPromptCaching({ OPENAI_PROMPT_CACHING: value })).toBe(isOn);
  });

  test("set to anything else raises an error naming the variable", () => {
    const read = () => readOpenAiPromptCaching({ OPENAI_PROMPT_CACHING: "no" });
    expect(read).toThrow(InvalidSettingError);
    expect(read).toThrow(/OPENAI_PROMPT_CACHING/);
  });
});

describe("the helper mock's hold", () => {
  test("is left to the mock when nothing is set", () => {
    expect(readHelperMockHoldRange(NOTHING_SET)).toEqual({});
  });

  test("is read from its variables", () => {
    const environment = { HELPER_MOCK_SHORTEST_HOLD_MS: "10", HELPER_MOCK_LONGEST_HOLD_MS: "20" };
    expect(readHelperMockHoldRange(environment)).toEqual({ shortestMs: 10, longestMs: 20 });
  });

  test("refuses a value that is not a whole number, naming the variable", () => {
    const read = () => readHelperMockHoldRange({ HELPER_MOCK_LONGEST_HOLD_MS: "soon" });
    expect(read).toThrow(InvalidSettingError);
    expect(read).toThrow(/HELPER_MOCK_LONGEST_HOLD_MS/);
  });

  test("is refused when its shortest is above its longest, naming both variables", () => {
    const check = () => checkedHoldRange({ shortestMs: 21, longestMs: 20 });
    expect(check).toThrow(InvalidSettingError);
    expect(check).toThrow(/HELPER_MOCK_SHORTEST_HOLD_MS.*21.*HELPER_MOCK_LONGEST_HOLD_MS.*20/);
  });

  test("is accepted when its shortest and longest are the same", () => {
    const range = { shortestMs: 20, longestMs: 20 };
    expect(checkedHoldRange(range)).toEqual(range);
  });
});

describe("the .env file", () => {
  let folder: string;
  const variable = "RAPHIE_CONFIG_TEST_VALUE";

  beforeEach(() => {
    folder = createScratchFolder("config");
    writeFileSync(join(folder, ".env"), `${variable}=from-the-file\n`);
    delete process.env[variable];
  });

  afterEach(() => {
    removeScratchFolder(folder);
    delete process.env[variable];
  });

  test("supplies a variable that is not already set", () => {
    loadEnvironmentFile(join(folder, ".env"));
    expect(process.env[variable]).toBe("from-the-file");
  });

  test("does not replace a variable that is already set", () => {
    process.env[variable] = "from-the-command-line";
    loadEnvironmentFile(join(folder, ".env"));
    expect(process.env[variable]).toBe("from-the-command-line");
  });

  test("may be missing", () => {
    expect(() => loadEnvironmentFile(join(folder, "no-such-file"))).not.toThrow();
  });
});

describe("the secrets the log must never hold", () => {
  test("the OpenAI key's value is among the log's secret values", () => {
    const settings = readSettings({ OPENAI_API_KEY: "  sk-test-value-0123456789  " });
    expect(settings.log.secretValues).toEqual(["sk-test-value-0123456789"]);
  });

  test("with no key set, there are none", () => {
    expect(readSettings({}).log.secretValues).toEqual([]);
  });
});

describe("a secret too short to be searched for", () => {
  const shortKey = "k".repeat(SHORTEST_SECRET - 1);

  test("an OpenAI key shorter than the shortest searched is refused, naming the variable", () => {
    expect(() => readOpenAiKey({ OPENAI_API_KEY: shortKey })).toThrow(MalformedSecretError);
    expect(() => readOpenAiKey({ OPENAI_API_KEY: shortKey })).toThrow(/OPENAI_API_KEY/);
  });

  test("the refusal says how long a key must be and does not repeat it", () => {
    let message = "";
    try {
      readOpenAiKey({ OPENAI_API_KEY: shortKey });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain(String(SHORTEST_SECRET));
    expect(message).not.toContain(shortKey);
  });

  test("an OpenAI key exactly as long as the shortest searched is taken", () => {
    const shortestKey = "k".repeat(SHORTEST_SECRET);
    expect(readOpenAiKey({ OPENAI_API_KEY: shortestKey })).toBe(shortestKey);
  });

  test("a database password that short is accepted, and only the whole address is searched for", () => {
    const local = "postgres://raphie:raphie@127.0.0.1:54329/raphie";
    const settings = readSettings({ DATABASE_URL: local });
    expect(settings.database.url).toBe(local);
    expect(settings.log.secretValues).toEqual([local]);
  });
});

describe("a secret that is malformed", () => {
  const brokenKey = "sk-first-half\nsecond-half";

  test("an OpenAI key with a line break in it is refused", () => {
    expect(() => readOpenAiKey({ OPENAI_API_KEY: brokenKey })).toThrow(/OPENAI_API_KEY/);
  });

  test("the refusal does not repeat the key", () => {
    let message = "";
    try {
      readOpenAiKey({ OPENAI_API_KEY: brokenKey });
    } catch (error) {
      message = String(error);
    }
    expect(message).not.toContain("first-half");
    expect(message).not.toContain("second-half");
  });

  test("a helper URL carrying a name and password is refused without repeating them", () => {
    let message = "";
    try {
      readSettings({ HELPER_URL: "https://someone:hunter2hunter2@example.com/x" });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("HELPER_URL");
    expect(message).not.toContain("hunter2hunter2");
  });
});

describe("the lines between the helper's three confidence treatments", () => {
  test("are 0.7 and 0.4 when nothing is set", () => {
    expect(readSettings(NOTHING_SET).helperConfidenceLines).toEqual({ high: 0.7, low: 0.4 });
  });

  test("are each set by its variable", () => {
    const settings = readSettings({ HELPER_CONFIDENCE_HIGH: "0.9", HELPER_CONFIDENCE_LOW: "0.2" });
    expect(settings.helperConfidenceLines).toEqual({ high: 0.9, low: 0.2 });
  });

  test.each(["0", "1", "0.5"])("a value of %j, from 0 to 1, is taken", (value) => {
    const settings = readSettings({ HELPER_CONFIDENCE_HIGH: value, HELPER_CONFIDENCE_LOW: "0" });
    expect(settings.helperConfidenceLines.high).toBe(Number(value));
  });

  const refusedValues = ["-0.1", "1.01", "seven", "", "0.5x"];
  test.each(
    ["HELPER_CONFIDENCE_HIGH", "HELPER_CONFIDENCE_LOW"].flatMap((variable) =>
      refusedValues.map((value) => [variable, value]),
    ),
  )("%s set to %j is refused, naming the variable", (variable, value) => {
    const read = () => readSettings({ [variable]: value });
    expect(read).toThrow(InvalidSettingError);
    expect(read).toThrow(new RegExp(`^${variable}`));
  });

  test("a lower line above the upper one is refused, naming both", () => {
    const read = () =>
      readSettings({ HELPER_CONFIDENCE_HIGH: "0.3", HELPER_CONFIDENCE_LOW: "0.5" });
    expect(read).toThrow(InvalidSettingError);
    expect(read).toThrow(/HELPER_CONFIDENCE_LOW.*HELPER_CONFIDENCE_HIGH/);
  });
});

describe("the most drafts of one email", () => {
  test("is 3 when nothing is set", () => {
    expect(readSettings(NOTHING_SET).maxDrafts).toBe(3);
  });

  test("is set by GUARDS_MAX_DRAFTS", () => {
    expect(readSettings({ GUARDS_MAX_DRAFTS: "2" }).maxDrafts).toBe(2);
  });

  test.each(["0", "-1", "two", "1.5"])(
    "GUARDS_MAX_DRAFTS set to %j is refused, naming it",
    (value) => {
      const read = () => readSettings({ GUARDS_MAX_DRAFTS: value });
      expect(read).toThrow(InvalidSettingError);
      expect(read).toThrow(/^GUARDS_MAX_DRAFTS/);
    },
  );
});

describe("the scenario HELPER_STUB names", () => {
  const SCENARIOS = ["high-confidence", "modelled"];

  test("is none when the variable is unset or empty", () => {
    expect(readHelperStubScenario(NOTHING_SET, SCENARIOS)).toBeUndefined();
    expect(readHelperStubScenario({ HELPER_STUB: "" }, SCENARIOS)).toBeUndefined();
  });

  test("is the variable's value when that is a scenario", () => {
    expect(readHelperStubScenario({ HELPER_STUB: "modelled" }, SCENARIOS)).toBe("modelled");
  });

  test("a value that is no scenario is refused, naming the variable and the scenarios", () => {
    const read = () => readHelperStubScenario({ HELPER_STUB: "on" }, SCENARIOS);
    expect(read).toThrow(InvalidSettingError);
    expect(read).toThrow(
      'HELPER_STUB is set to "on", but it must be one of: high-confidence, modelled.',
    );
  });
});

describe("the helper's address", () => {
  test("is none when HELPER_URL is unset or empty: the program has no address of its own to fall back on", () => {
    expect(readSettings(NOTHING_SET).helperUrl).toBeUndefined();
    expect(readSettings({ HELPER_URL: "" }).helperUrl).toBeUndefined();
  });

  test("is HELPER_URL when a person set it", () => {
    expect(readSettings({ HELPER_URL: "http://127.0.0.1:1/x" }).helperUrl).toBe(
      "http://127.0.0.1:1/x",
    );
  });
});

describe("the helper's slow limit", () => {
  test("is 5000 ms when nothing is set", () => {
    expect(readSettings(NOTHING_SET).helperSlowAlertMs).toBe(5_000);
  });

  test("is set by HELPER_SLOW_ALERT_MS", () => {
    expect(readSettings({ HELPER_SLOW_ALERT_MS: "8000" }).helperSlowAlertMs).toBe(8_000);
  });

  test("a value that is not a whole number above zero is refused, naming the variable", () => {
    expect(() => readSettings({ HELPER_SLOW_ALERT_MS: "soon" })).toThrow(/^HELPER_SLOW_ALERT_MS/);
  });
});
