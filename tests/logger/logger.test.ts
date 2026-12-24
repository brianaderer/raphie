import { chmodSync, existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LogLevel } from "../../src/config/config.ts";
import { EventName } from "../../src/events/events.ts";
import { createLogger } from "../../src/logger/logger.ts";
import { logLinesIn } from "../support/log-lines.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

let scratch: string;

beforeEach(() => {
  scratch = createScratchFolder("logger");
});

afterEach(() => {
  chmodSync(scratch, 0o700);
  removeScratchFolder(scratch);
  vi.restoreAllMocks();
});

function loggerIn(directory: string, leastLevel = LogLevel.Trace) {
  return createLogger({ directory, leastLevel, secretValues: [] });
}

describe("where the log is written", () => {
  test("a folder that does not exist is created, and the first event is in the file", () => {
    const directory = join(scratch, "not", "there", "yet");
    const logger = loggerIn(directory);
    logger.info(EventName.RequestStarted, { requestId: "r1" });
    expect(existsSync(directory)).toBe(true);
    expect(logLinesIn(logger.filePath)).toHaveLength(1);
  });

  test("the file is named for the day, in UTC", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(basename(loggerIn(scratch).filePath)).toBe(`${today}.log`);
  });

  test("a second logger on the same file appends, and the earlier lines are still there", () => {
    loggerIn(scratch).info(EventName.RequestStarted, { requestId: "first" });
    const second = loggerIn(scratch);
    second.info(EventName.RequestStarted, { requestId: "second" });
    expect(logLinesIn(second.filePath).map((line) => line.requestId)).toEqual(["first", "second"]);
  });

  test("a line is in the file as soon as the call returns", () => {
    const logger = loggerIn(scratch);
    logger.warn(EventName.AttemptFailed, { attempt: 1 });
    expect(readFileSync(logger.filePath, "utf8")).toContain(EventName.AttemptFailed);
  });
});

describe("what every line carries", () => {
  test("the time, the level, the event's name and the id of the run", () => {
    const logger = loggerIn(scratch);
    logger.info(EventName.RequestStarted, {});
    const [line] = logLinesIn(logger.filePath);
    expect(line).toMatchObject({
      level: "info",
      event: EventName.RequestStarted,
      runId: logger.runId,
    });
    expect(String(line?.time)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  test("two loggers have different run ids", () => {
    expect(loggerIn(scratch).runId).not.toBe(loggerIn(scratch).runId);
  });

  test.each(Object.values(LogLevel))("the %s level writes its own name", (level) => {
    const logger = loggerIn(scratch);
    logger[level](EventName.RequestStarted, {});
    expect(logLinesIn(logger.filePath).at(-1)?.level).toBe(level);
  });

  test("a large body is written whole", () => {
    const body = "x".repeat(200_000);
    const logger = loggerIn(scratch);
    logger.debug(EventName.AttemptAnswered, { body });
    expect(logLinesIn(logger.filePath)[0]?.body).toBe(body);
  });
});

describe("the least level", () => {
  test("an event below it is not written, and one at it is", () => {
    const logger = loggerIn(scratch, LogLevel.Warn);
    logger.info(EventName.RequestStarted, {});
    logger.warn(EventName.AttemptFailed, {});
    expect(logLinesIn(logger.filePath).map((line) => line.level)).toEqual(["warn"]);
  });
});

describe("secrets", () => {
  const secret = "sk-not-a-real-key-0123456789";

  test("an Authorization header's value is not in the file, and its length is", () => {
    const logger = loggerIn(scratch);
    logger.info(EventName.RequestStarted, { headers: { Authorization: `Bearer ${secret}` } });
    const written = readFileSync(logger.filePath, "utf8");
    expect(written).not.toContain(secret);
    expect(written).toContain(`${`Bearer ${secret}`.length} characters`);
  });

  test("the header is hidden however its name is capitalised", () => {
    const logger = loggerIn(scratch);
    logger.info(EventName.RequestStarted, { headers: { authorization: secret } });
    expect(readFileSync(logger.filePath, "utf8")).not.toContain(secret);
  });

  test("a secret held by an object that is not a plain record is hidden too", () => {
    class RequestHeaders {
      authorization = secret;
      accept = "application/json";
    }
    const logger = loggerIn(scratch);
    logger.info(EventName.AttemptStarted, { headers: new RequestHeaders() });
    const text = readFileSync(logger.filePath, "utf8");
    expect(text).not.toContain(secret);
    expect(text).toContain("application/json");
  });

  test("a secret carried by an error is hidden, and the error's message is kept", () => {
    const refused = Object.assign(new Error("the service refused"), {
      headers: { authorization: secret },
    });
    const logger = loggerIn(scratch);
    logger.info(EventName.AttemptFailed, { cause: refused });
    const text = readFileSync(logger.filePath, "utf8");
    expect(text).not.toContain(secret);
    expect(text).toContain("the service refused");
  });

  test("a secret in what an object writes itself as is hidden", () => {
    const selfWriting = { toJSON: () => ({ authorization: secret, accept: "application/json" }) };
    const logger = loggerIn(scratch);
    logger.info(EventName.AttemptStarted, { headers: selfWriting });
    const text = readFileSync(logger.filePath, "utf8");
    expect(text).not.toContain(secret);
    expect(text).toContain("application/json");
  });

  test("an object that holds itself is written, with the repeat marked", () => {
    class Knot {
      self: Knot = this;
      label = "tied";
    }
    const logger = loggerIn(scratch);
    logger.info(EventName.AttemptStarted, { knot: new Knot() });
    const text = readFileSync(logger.filePath, "utf8");
    expect(text).toContain("tied");
    expect(text).toContain("[Circular]");
  });

  test("a date is written as its ISO time", () => {
    const logger = loggerIn(scratch);
    logger.info(EventName.AlertRaised, { at: new Date("2026-12-23T10:00:00.000Z") });
    expect(readFileSync(logger.filePath, "utf8")).toContain('"at":"2026-12-23T10:00:00.000Z"');
  });

  test("a field named for the OpenAI key is hidden wherever it is nested", () => {
    const logger = loggerIn(scratch);
    logger.info(EventName.RequestStarted, { settings: [{ OPENAI_API_KEY: secret }] });
    expect(readFileSync(logger.filePath, "utf8")).not.toContain(secret);
  });

  test("an Idempotency-Key header's value is in the file whole", () => {
    const logger = loggerIn(scratch);
    logger.info(EventName.RequestStarted, {
      headers: { "Idempotency-Key": "key-shared-by-attempts" },
    });
    expect(readFileSync(logger.filePath, "utf8")).toContain("key-shared-by-attempts");
  });
});

describe("a log that cannot be written", () => {
  test("says so on standard error once, and the caller's work goes on", () => {
    chmodSync(scratch, 0o500);
    const complaints = vi.spyOn(console, "error").mockImplementation(() => {});
    const logger = loggerIn(join(scratch, "cannot-be-made"));
    expect(() => {
      logger.info(EventName.RequestStarted, {});
      logger.info(EventName.RequestStarted, {});
    }).not.toThrow();
    expect(complaints).toHaveBeenCalledTimes(1);
    expect(String(complaints.mock.calls[0]?.[0])).toContain("cannot-be-made");
  });
});

describe("the program's own secrets, wherever they turn up in a line", () => {
  const ourKey = "sk-not-a-real-key-abcdefghijklmnop";

  function loggerKnowing(...secretValues: string[]) {
    return createLogger({ directory: scratch, leastLevel: LogLevel.Trace, secretValues });
  }

  function lineWritten(fields: Record<string, unknown>, ...secretValues: string[]): string {
    const logger = loggerKnowing(...secretValues);
    logger.info(EventName.AttemptFailed, fields);
    return readFileSync(logger.filePath, "utf8");
  }

  test("a secret in the middle of a sentence is hidden", () => {
    const text = lineWritten({ error: `401 for Bearer ${ourKey}, try again` }, ourKey);
    expect(text).not.toContain(ourKey);
    expect(text).toContain("401 for Bearer [hidden, 34 characters], try again");
  });

  test("a secret under a name nobody listed is hidden", () => {
    const text = lineWritten({ headers: { "x-some-new-header": ourKey } }, ourKey);
    expect(text).not.toContain(ourKey);
  });

  test("a secret inside a Map, which has no fields to search, is hidden", () => {
    const text = lineWritten({ carried: [...new Map([["k", ourKey]])] }, ourKey);
    expect(text).not.toContain(ourKey);
  });

  test("a secret holding characters JSON writes differently is hidden", () => {
    const awkward = 'pass"word\\with-quotes-and-slashes';
    const text = lineWritten({ note: `it was ${awkward}` }, awkward);
    expect(text).not.toContain("with-quotes-and-slashes");
  });

  test("every secret known is hidden, not only the first", () => {
    const another = "another-secret-value-0123456789";
    const text = lineWritten({ a: ourKey, b: another, c: ourKey }, ourKey, another);
    expect(text).not.toContain(ourKey);
    expect(text).not.toContain(another);
  });

  test("a value too short to be a secret is not searched for, so ordinary text is left alone", () => {
    const text = lineWritten({ note: "the cat sat" }, "cat");
    expect(text).toContain("the cat sat");
  });

  test("the line is still JSON with its other fields whole", () => {
    const text = lineWritten({ error: `Bearer ${ourKey}`, attempt: 2 }, ourKey);
    expect(JSON.parse(text)).toMatchObject({ attempt: 2, event: EventName.AttemptFailed });
  });
});

describe("the settings a logger is made with", () => {
  test("must say what the program's secrets are: a logger cannot be made without them", () => {
    // @ts-expect-error: settings without secret values are refused when the program is compiled.
    const made = () => createLogger({ directory: scratch, leastLevel: LogLevel.Trace });
    expect(made).toBeTypeOf("function");
  });
});

describe("headers that carry a secret, by name", () => {
  test.each(["set-cookie", "Cookie", "proxy-authorization", "x-api-key", "api-key"])(
    "the value of %s is hidden",
    (name) => {
      const logger = createLogger({
        directory: scratch,
        leastLevel: LogLevel.Trace,
        secretValues: [],
      });
      logger.info(EventName.AttemptAnswered, { headers: { [name]: "session=abcdef0123456789" } });
      expect(readFileSync(logger.filePath, "utf8")).not.toContain("abcdef0123456789");
    },
  );
});

describe("a value the search cannot get through", () => {
  function lineFor(fields: Record<string, unknown>): string {
    const logger = createLogger({
      directory: scratch,
      leastLevel: LogLevel.Trace,
      secretValues: [],
    });
    logger.info(EventName.AttemptAnswered, { ...fields, attempt: 7 });
    return readFileSync(logger.filePath, "utf8");
  }

  test("an answer nested thousands deep still gets its line, cut off where it is too deep", () => {
    let nested: unknown = "the bottom";
    for (let depth = 0; depth < 20_000; depth++) nested = { inner: nested };
    const text = lineFor({ body: nested });
    expect(text).toContain('"attempt":7');
    expect(text).toContain("[Too deep]");
  });

  test("a value that throws when read costs only itself, not the line", () => {
    const hostile = {
      toJSON() {
        throw new TypeError("no");
      },
    };
    const text = lineFor({ hostile, kept: "still here" });
    expect(text).toContain("still here");
    expect(text).toContain("[Unreadable: TypeError]");
  });

  test("the same object in two places is written in both, not marked as a repeat", () => {
    const shared = { label: "twice" };
    const text = lineFor({ first: shared, second: shared });
    expect(text.match(/twice/g)).toHaveLength(2);
  });
});
