import { afterEach, describe, expect, test, vi } from "vitest";
import { EveryDraftRejectedError } from "../../src/agent/email-errors.ts";
import type { EmailRunEvent, WrittenEmail } from "../../src/agent/email-graph.ts";
import { showEmail, showFailure } from "../../src/cli/email-outcome.ts";
import { EmailStatusPrinter, type StatusLimits } from "../../src/cli/email-status.ts";
import { EventName } from "../../src/events/events.ts";
import { ConditionCouldNotRunError } from "../../src/guards/guards.ts";
import { HelperUnavailableError } from "../../src/helper/helper-client.ts";
import type { ModelCandidate } from "../../src/model/chooser.ts";
import { ModelAnswerEmptyError } from "../../src/model/handler.ts";
import type { AttemptRecord } from "../../src/requester/requester.ts";

// A condition whose own code raises cannot be caused from outside the process, so this path is
// driven through the function write-email calls when its run fails.

const NO_SECRET_VALUES: readonly string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
});

function linesShownFor(failure: unknown): string[] {
  const shown: string[] = [];
  vi.spyOn(console, "error").mockImplementation((line: unknown) => shown.push(String(line)));
  showFailure(failure, "run-1", NO_SECRET_VALUES);
  return shown;
}

describe("write-email's failure, when a condition's code raises", () => {
  test("names the condition and its error, and says how to resume", () => {
    const failure = new ConditionCouldNotRunError("no em dash", new Error("broken"));
    expect(linesShownFor(failure)).toEqual([
      'The guards\' condition "no em dash" could not run: broken',
      "To resume it: npm run cli -- resume run-1",
    ]);
  });
});

describe("write-email's failure, when the model answers with no text", () => {
  test("says which model answered with nothing, and how to resume", () => {
    const candidate = { provider: { name: "openai" }, model: "m" } as ModelCandidate;
    expect(linesShownFor(new ModelAnswerEmptyError(candidate))).toEqual([
      "openai m answered with no text.",
      "To resume it: npm run cli -- resume run-1",
    ]);
  });
});

describe("write-email's failure, of a kind the program does not expect", () => {
  test("is raised, not shown as a run's failure", () => {
    expect(() => linesShownFor(new TypeError("a defect"))).toThrow(TypeError);
  });
});

describe("what write-email and resume print, when the model repeated the key", () => {
  const KEY = "sk-not-a-real-key-0123456789";
  const HIDDEN = `[hidden, ${KEY.length} characters]`;

  function everythingPrintedBy(show: () => void): string {
    const printed: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line: unknown) => printed.push(String(line)));
    vi.spyOn(process.stdout, "write").mockImplementation((text: string | Uint8Array) => {
      printed.push(String(text));
      return true;
    });
    show();
    return printed.join("\n");
  }

  test("the email is printed without the key", () => {
    const written = {
      email: `Hi Jane,\n\nYour key is ${KEY}.\n`,
      alignment: { kind: "unavailable", reason: "not asked" },
    } as WrittenEmail;
    const printed = everythingPrintedBy(() => showEmail(written, [KEY]));
    expect(printed).toContain(`Your key is ${HIDDEN}.`);
    expect(printed).not.toContain(KEY);
  });

  test("the last rejected draft is printed without the key", () => {
    const lastDraft = { number: 3, text: `Your key is ${KEY}.`, issues: [] };
    const failure = new EveryDraftRejectedError(lastDraft, 3);
    const printed = everythingPrintedBy(() => showFailure(failure, "run-1", [KEY]));
    expect(printed).toContain(`Your key is ${HIDDEN}.`);
    expect(printed).not.toContain(KEY);
  });

  test("the last rejected draft's issues are printed without the key", () => {
    const issue = { rule: "No key", location: `"Your key is ${KEY}." repeats a key.` };
    const lastDraft = { number: 3, text: "Hi Jane,", issues: [issue] };
    const failure = new EveryDraftRejectedError(lastDraft, 3);
    const printed = everythingPrintedBy(() => showFailure(failure, "run-1", [KEY]));
    expect(printed).toContain(`Your key is ${HIDDEN}.`);
    expect(printed).not.toContain(KEY);
  });

  test("a rejected draft's status lines are printed without the key", () => {
    const limits = { helperPolicy: {}, helperSlowAlertMs: 1000 } as StatusLimits;
    const status = new EmailStatusPrinter({ limits, secretValues: [KEY] });
    const issue = {
      condition: "no-key",
      rule: "No key",
      excerpt: `Your key is ${KEY}.`,
      explanation: "It repeats a key.",
    };
    const rejection = { name: EventName.GuardsReject, draftNumber: 1, issues: [issue] };
    const printed = everythingPrintedBy(() => status.print(rejection as EmailRunEvent));
    expect(printed).toContain(`Your key is ${HIDDEN}.`);
    expect(printed).not.toContain(KEY);
  });

  test("a helper's failure is printed without the key", () => {
    const attempt = { attempt: 1, status: 503, error: `refused ${KEY}` } as AttemptRecord;
    const failure = new HelperUnavailableError(`unavailable ${KEY}`, [attempt]);
    const printed = everythingPrintedBy(() => showFailure(failure, "run-1", [KEY]));
    expect(printed).toContain(`unavailable ${HIDDEN}`);
    expect(printed).toContain(`refused ${HIDDEN}`);
    expect(printed).not.toContain(KEY);
  });
});
