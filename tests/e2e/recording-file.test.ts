import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";
import { outcomeLines, placeholdersIn } from "./support/outcome.ts";
import type { Recording } from "./support/recording.ts";
import {
  RecordingHoldsSecretError,
  RecordingLacksItsEmailError,
  readRecording,
  writeRecording,
} from "./support/recording-file.ts";

const KEY = "sk-proj-a-key-that-must-never-be-written";

function recordingOf(text: string): Recording {
  return {
    caseName: "greeting",
    recordedAt: "2026-12-23T12:00:00.000Z",
    commit: "abc1234",
    exchanges: [
      {
        request: { method: "POST", path: "/responses", body: { input: "Say hello." } },
        response: { status: 200, contentType: "application/json", body: { text } },
      },
    ],
    outcome: { exitCode: 0, stdout: [text], stderr: [] },
  };
}

/** A recording of a run as the database held it: the graph that ran it, how it ended, its email rows. */
function recordingOfStoredRun(
  run: { graph: string; status: string },
  emails: unknown[],
): Recording {
  const recording = recordingOf("Hello.");
  return {
    ...recording,
    outcome: { ...recording.outcome, storedRun: { run, emails, attempts: [] } },
  };
}

let folder: string;

beforeEach(() => {
  folder = createScratchFolder("recording-file");
});

afterEach(() => {
  removeScratchFolder(folder);
});

describe("a recording on disk", () => {
  test("is read back as it was written", () => {
    const file = join(folder, "greeting.json");
    writeRecording(file, recordingOf("Hello."), [{ name: "OPENAI_API_KEY", value: KEY }]);
    expect(readRecording(file)).toEqual(recordingOf("Hello."));
  });

  test("is not written when it holds a secret, and the error names the setting, not the value", () => {
    const file = join(folder, "greeting.json");
    const write = () =>
      writeRecording(file, recordingOf(`Your key is ${KEY}`), [
        { name: "OPENAI_API_KEY", value: KEY },
      ]);
    expect(write).toThrow(RecordingHoldsSecretError);
    expect(write).toThrow(/OPENAI_API_KEY/);
    expect(messageOf(write)).not.toContain(KEY);
    expect(readdirSync(folder)).toEqual([]);
  });

  test("of an email run that succeeded and stored no email row is not written, and the error says why", () => {
    const file = join(folder, "greeting.json");
    const succeededWithNoRow = recordingOfStoredRun({ graph: "email", status: "succeeded" }, []);
    const write = () => writeRecording(file, succeededWithNoRow, []);
    expect(write).toThrow(RecordingLacksItsEmailError);
    expect(write).toThrow(/succeeded.*no row in the emails table/);
    expect(readdirSync(folder)).toEqual([]);
  });

  test.for([
    [
      "an email run that succeeded and stored its email",
      { graph: "email", status: "succeeded" },
      [{}],
    ],
    ["an email run that failed and stored none", { graph: "email", status: "failed" }, []],
    ["a hello run, which writes no email", { graph: "hello", status: "succeeded" }, []],
  ] as const)("of %s is written", ([, run, emails]) => {
    const file = join(folder, "greeting.json");
    writeRecording(file, recordingOfStoredRun(run, [...emails]), []);
    expect(readdirSync(folder)).toEqual(["greeting.json"]);
  });

  test("replaces an earlier file whole and leaves no other file behind", () => {
    const file = join(folder, "greeting.json");
    writeFileSync(file, "an earlier recording");
    writeRecording(file, recordingOf("Hello."), []);
    expect(readdirSync(folder)).toEqual(["greeting.json"]);
    expect(JSON.parse(readFileSync(file, "utf8")).outcome.stdout).toEqual(["Hello."]);
  });

  test("that does not exist is refused with the command that records it", () => {
    const file = join(folder, "missing.json");
    expect(existsSync(file)).toBe(false);
    expect(() => readRecording(file, "greeting")).toThrow(
      /no recording.*npm run test:e2e:record -- -t "greeting"/s,
    );
  });
});

describe("what the program printed, as kept in a recording", () => {
  test("puts the port of a server on this machine as a placeholder", () => {
    const alert = "ALERT  helper  failed  http://127.0.0.1:53827/company-analysis  <n> ms";
    expect(outcomeLines(alert)).toEqual([
      "ALERT  helper  failed  http://127.0.0.1:<port>/company-analysis  <n> ms",
    ]);
  });

  test("puts a moment in UTC to the millisecond, as a checkpoint is listed with, as a placeholder", () => {
    const listed = "1f1ff2c3-fd78-6990-ffff-aae030715f9d  input      2026-12-23T23:54:53.993Z";
    expect(outcomeLines(listed)).toEqual(["<id>  input      <time>"]);
  });

  test("puts a duration with a fraction, as the median of two calls, as one placeholder", () => {
    const tally = "Tally, openai gpt-5.5: 2 calls, 0 failed, median 618.5 ms, slowest 702 ms";
    expect(outcomeLines(tally)).toEqual([
      "Tally, openai gpt-5.5: 2 calls, 0 failed, median <n> ms, slowest <n> ms",
    ]);
  });

  test("gives the same lines when given lines it has already made", () => {
    const lines = outcomeLines("Run: 3f2c9a1e-8b7d-4c6e-9f00-1a2b3c4d5e6f\nhttp://127.0.0.1:9/");
    expect(placeholdersIn(lines)).toEqual(lines);
    expect(placeholdersIn(["http://127.0.0.1:53827/"])).toEqual(["http://127.0.0.1:<port>/"]);
  });

  test("puts the parts that vary by run as placeholders", () => {
    const printed = [
      "Run: 3f2c9a1e-8b7d-4c6e-9f00-1a2b3c4d5e6f",
      "· attempt 1: answered, 812 ms",
      "Log: /tmp/raphie-cli-x/logs/2026-12-23.log",
      "Hello, Jane.",
      "",
    ].join("\n");
    expect(outcomeLines(printed)).toEqual([
      "Run: <id>",
      "· attempt 1: answered, <n> ms",
      "Log: <path>",
      "Hello, Jane.",
    ]);
  });
});

function messageOf(action: () => void): string {
  try {
    action();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("it did not throw");
}
