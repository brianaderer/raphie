import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type AlertChannel, Alerter, AlertKind } from "../../src/alerts/alerter.ts";
import { LogLevel } from "../../src/config/config.ts";
import { EventName } from "../../src/events/events.ts";
import { createLogger, type Logger } from "../../src/logger/logger.ts";
import { logLinesIn } from "../support/log-lines.ts";
import { RememberingChannel } from "../support/remembering-channel.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const SLOW_LIMIT_MS = 5_000;

class BrokenChannel implements AlertChannel {
  deliver(): void {
    throw new Error("the pager is unplugged");
  }
}

let scratch: string;
let logger: Logger;
let channel: RememberingChannel;

beforeEach(() => {
  scratch = createScratchFolder("alerts");
  logger = createLogger({ directory: scratch, leastLevel: LogLevel.Trace, secretValues: [] });
  channel = new RememberingChannel();
});

afterEach(() => {
  removeScratchFolder(scratch);
});

function call(durationMs: number, failed = false) {
  return {
    source: "model",
    subject: "openai some-model",
    durationMs,
    failed,
    detail: "status 503",
  };
}

function loggedLines(): Record<string, unknown>[] {
  return logLinesIn(logger.filePath);
}

describe("deciding whether a call is worth an alert", () => {
  test("a call that failed raises a Failed alert, however quick it was", () => {
    new Alerter([channel], logger).reportCall(call(10, true), SLOW_LIMIT_MS);
    expect(channel.delivered).toMatchObject([
      { kind: AlertKind.Failed, source: "model", durationMs: 10 },
    ]);
  });

  test("a call longer than the limit raises a Slow alert", () => {
    new Alerter([channel], logger).reportCall(call(SLOW_LIMIT_MS + 1), SLOW_LIMIT_MS);
    expect(channel.delivered).toMatchObject([{ kind: AlertKind.Slow }]);
  });

  test("a call exactly at the limit raises nothing", () => {
    new Alerter([channel], logger).reportCall(call(SLOW_LIMIT_MS), SLOW_LIMIT_MS);
    expect(channel.delivered).toEqual([]);
  });

  test("a quick success raises nothing", () => {
    new Alerter([channel], logger).reportCall(call(40), SLOW_LIMIT_MS);
    expect(channel.delivered).toEqual([]);
  });

  test("each service is judged by the limit it gives", () => {
    const alerter = new Alerter([channel], logger);
    alerter.reportCall({ ...call(800), source: "helper" }, 500);
    alerter.reportCall({ ...call(800), source: "model" }, SLOW_LIMIT_MS);
    expect(channel.delivered.map((alert) => alert.source)).toEqual(["helper"]);
  });
});

describe("delivering an alert", () => {
  test("every channel receives it", () => {
    const second = new RememberingChannel();
    new Alerter([channel, second], logger).reportCall(call(10, true), SLOW_LIMIT_MS);
    expect(channel.delivered).toHaveLength(1);
    expect(second.delivered).toHaveLength(1);
  });

  test("a channel that throws stops neither the next channel nor the caller", () => {
    const alerter = new Alerter([new BrokenChannel(), channel], logger);
    expect(() => alerter.reportCall(call(10, true), SLOW_LIMIT_MS)).not.toThrow();
    expect(channel.delivered).toHaveLength(1);
  });

  test("a channel that throws is in the log", () => {
    new Alerter([new BrokenChannel()], logger).reportCall(call(10, true), SLOW_LIMIT_MS);
    const failure = loggedLines().find((line) => line.event === EventName.AlertNotDelivered);
    expect(failure).toMatchObject({ level: "error", error: "the pager is unplugged" });
  });

  test("the alert is in the log at warn", () => {
    new Alerter([channel], logger).reportCall(call(10, true), SLOW_LIMIT_MS);
    const raised = loggedLines().find((line) => line.event === EventName.AlertRaised);
    expect(raised).toMatchObject({
      level: "warn",
      kind: AlertKind.Failed,
      subject: "openai some-model",
    });
  });
});

describe("the record of an alert", () => {
  test("holds the time it was raised, as an ISO time", () => {
    new Alerter([channel], logger).reportCall(call(10, true), SLOW_LIMIT_MS);
    const raised = loggedLines().find((line) => line.event === EventName.AlertRaised);
    expect(String(raised?.at)).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
