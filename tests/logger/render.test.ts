import { describe, expect, test } from "vitest";
import { EventName } from "../../src/events/events.ts";
import { renderLogLine } from "../../src/logger/render.ts";

function line(fields: Record<string, unknown>): string {
  return JSON.stringify({
    level: "info",
    time: "2026-12-23T19:35:40.123Z",
    runId: "9f1c2d3e-0000-4000-8000-000000000000",
    event: EventName.RequestStarted,
    ...fields,
  });
}

describe("one log line, rendered for a person", () => {
  test("starts with the time, the level and the event", () => {
    expect(renderLogLine(line({}))).toMatch(
      /^2026-12-23 19:35:40\.123Z {2}INFO {3}request started/,
    );
  });

  test("pads the level so that events line up", () => {
    const warning = renderLogLine(line({ level: "warn", event: EventName.AttemptFailed }));
    const failure = renderLogLine(line({ level: "error", event: EventName.RequestFailed }));
    expect(warning.indexOf("attempt failed")).toBe(failure.indexOf("request failed"));
  });

  test("shows the request's id shortened to its first eight characters", () => {
    const rendered = renderLogLine(line({ requestId: "a1b2c3d4-5555-4666-8777-888888888888" }));
    expect(rendered).toContain("[a1b2c3d4]");
    expect(rendered).not.toContain("5555");
  });

  test("shows each remaining field by name", () => {
    const rendered = renderLogLine(line({ attempt: 2, status: 503 }));
    expect(rendered).toContain("attempt: 2");
    expect(rendered).toContain("status: 503");
  });

  test("leaves the run's id out, since every line of a run has the same one", () => {
    expect(renderLogLine(line({}))).not.toContain("9f1c2d3e");
  });

  test("indents a field that holds an object beneath the line, as readable JSON", () => {
    const rendered = renderLogLine(line({ body: { vertical: "igaming" } }));
    expect(rendered).toContain('\n    body: {\n      "vertical": "igaming"\n    }');
  });

  test("prints a line that is not JSON unchanged, marked as unreadable", () => {
    expect(renderLogLine("half a li")).toBe("?? not a log line: half a li");
  });

  test("prints a JSON line that is not an event unchanged, marked as unreadable", () => {
    expect(renderLogLine("[1,2]")).toBe("?? not a log line: [1,2]");
  });
});
