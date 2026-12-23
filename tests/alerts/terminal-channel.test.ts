import { afterEach, describe, expect, test, vi } from "vitest";
import { AlertKind } from "../../src/alerts/alerter.ts";
import { TerminalChannel } from "../../src/alerts/terminal-channel.ts";

const ALERT = {
  source: "model",
  kind: AlertKind.Slow,
  subject: "openai some-model",
  durationMs: 6_200,
  detail: "answered",
  at: new Date("2026-12-23T20:00:00.000Z"),
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the terminal channel", () => {
  test("prints one line on standard error, and nothing on standard output", () => {
    const standardError = vi.spyOn(console, "error").mockImplementation(() => {});
    const standardOutput = vi.spyOn(console, "log").mockImplementation(() => {});
    new TerminalChannel().deliver(ALERT);
    expect(standardError).toHaveBeenCalledTimes(1);
    expect(standardOutput).not.toHaveBeenCalled();
  });

  test("names the source, the kind, the subject and the duration", () => {
    const standardError = vi.spyOn(console, "error").mockImplementation(() => {});
    new TerminalChannel().deliver(ALERT);
    const line = String(standardError.mock.calls[0]?.[0]);
    expect(line).toMatch(/^ALERT/);
    for (const part of ["model", "slow", "openai some-model", "6200 ms", "answered"])
      expect(line).toContain(part);
  });
});
