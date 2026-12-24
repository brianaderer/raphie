import { describe, expect, test, vi } from "vitest";
import { EventName, type GuardsEvent, type RequestEvent } from "../../src/events/events.ts";
import { type Condition, issueOf, verdictOf } from "../../src/guards/condition.ts";
import { BRIEF_CONDITIONS } from "../../src/guards/conditions/brief-conditions.ts";
import {
  ConditionCouldNotRunError,
  DraftNotCompletedError,
  EmptyDraftError,
  Guards,
  NO_FRAME,
} from "../../src/guards/guards.ts";
import { failureOf } from "../support/failure-of.ts";

const REQUEST_ID = "request-1";
const DRAFT_NUMBER = 2;
const SUCCEEDED: RequestEvent = {
  requestId: REQUEST_ID,
  name: EventName.RequestSucceeded,
  attempts: 1,
  totalMs: 10,
};
const FAILURE_REASON = "the request's total time limit was spent";
const FAILED: RequestEvent = {
  requestId: REQUEST_ID,
  name: EventName.RequestFailed,
  attempts: 3,
  totalMs: 900,
  reason: FAILURE_REASON,
};

function tokenOf(text: string): RequestEvent {
  return { requestId: REQUEST_ID, name: EventName.Token, text };
}

async function* streamOf(events: RequestEvent[]): AsyncGenerator<RequestEvent> {
  yield { requestId: REQUEST_ID, name: EventName.RequestStarted };
  yield* events;
}

function completedStreamOf(...tokens: string[]): AsyncGenerator<RequestEvent> {
  return streamOf([...tokens.map(tokenOf), SUCCEEDED]);
}

function draftOf(events: AsyncIterable<RequestEvent>) {
  return { number: DRAFT_NUMBER, events, frame: NO_FRAME };
}

/** A condition that remembers each email it was asked about, and finds one issue per explanation. */
function recordingCondition(name: string, explanationsOfIssues: string[] = []) {
  const emails: string[] = [];
  const condition: Condition = {
    name,
    rule: `the rule of ${name}`,
    async check(email) {
      emails.push(email);
      const issues = explanationsOfIssues.map((explanation) =>
        issueOf(condition, email, explanation),
      );
      return verdictOf(condition, issues);
    },
  };
  return { condition, emails };
}

async function eventsOfCheck(guards: Guards, events: AsyncIterable<RequestEvent>) {
  const seen: GuardsEvent[] = [];
  const report = await guards.check(draftOf(events), (event) => seen.push(event));
  return { seen, report };
}

describe("the guards on one draft", () => {
  test("emit streaming, checking, then pass for a draft that passes every condition", async () => {
    const guards = new Guards(BRIEF_CONDITIONS);
    const { seen, report } = await eventsOfCheck(guards, completedStreamOf("We help", " teams."));
    expect(seen).toEqual([
      { name: EventName.GuardsStreaming, draftNumber: DRAFT_NUMBER },
      { name: EventName.GuardsChecking, draftNumber: DRAFT_NUMBER },
      { name: EventName.GuardsPass, draftNumber: DRAFT_NUMBER },
    ]);
    expect(report).toMatchObject({ draftNumber: DRAFT_NUMBER, passed: true, issues: [] });
  });

  test("end in reject carrying every issue of every failed condition, not only the first", async () => {
    const guards = new Guards(BRIEF_CONDITIONS);
    const draft = completedStreamOf("We help \u2014 truly! Teams are fantastic! Thanks.");
    const { seen, report } = await eventsOfCheck(guards, draft);
    const conditionsFound = ["no em dash", "no fantastic", "one exclamation mark at most"];
    expect(seen.at(-1)).toEqual({
      name: EventName.GuardsReject,
      draftNumber: DRAFT_NUMBER,
      issues: report.issues,
    });
    expect(report.issues.map((issue) => issue.condition)).toEqual(conditionsFound);
    expect(report.passed).toBe(false);
  });

  test("check the whole draft, collected from its tokens", async () => {
    const { condition, emails } = recordingCondition("recording");
    await eventsOfCheck(new Guards([condition]), completedStreamOf("We help", " teams", "."));
    expect(emails).toEqual(["We help teams."]);
  });

  test("call no condition while tokens are still arriving", async () => {
    let streamCompleted = false;
    const completionSeenByCondition: boolean[] = [];
    const condition: Condition = {
      name: "watching",
      rule: "watching",
      async check() {
        completionSeenByCondition.push(streamCompleted);
        return verdictOf(condition, []);
      },
    };
    async function* stream(): AsyncGenerator<RequestEvent> {
      yield tokenOf("We help.");
      yield tokenOf(" You grow.");
      streamCompleted = true;
      yield SUCCEEDED;
    }
    await eventsOfCheck(new Guards([condition]), stream());
    expect(completionSeenByCondition).toEqual([true]);
  });

  test("do not check a stream that breaks off, and emit neither reject nor pass", async () => {
    const broken = new Error("the answer broke off");
    async function* stream(): AsyncGenerator<RequestEvent> {
      yield tokenOf("We help");
      throw broken;
    }
    const { condition, emails } = recordingCondition("recording");
    const seen: GuardsEvent[] = [];
    const failure = await failureOf(
      new Guards([condition]).check(draftOf(stream()), (event) => seen.push(event)),
    );
    expect(failure).toBe(broken);
    expect(seen.map((event) => event.name)).toEqual([EventName.GuardsStreaming]);
    expect(emails).toEqual([]);
  });

  test("do not check a request that failed, and fail with the reason it gave", async () => {
    const { condition, emails } = recordingCondition("recording");
    const seen: GuardsEvent[] = [];
    const failure = await failureOf(
      new Guards([condition]).check(draftOf(streamOf([tokenOf("We"), FAILED])), (event) =>
        seen.push(event),
      ),
    );
    expect(failure).toBeInstanceOf(DraftNotCompletedError);
    expect((failure as Error).message).toContain(FAILURE_REASON);
    expect(seen.map((event) => event.name)).toEqual([EventName.GuardsStreaming]);
    expect(emails).toEqual([]);
  });

  test("do not check a stream that ends before the request succeeded", async () => {
    const { condition, emails } = recordingCondition("recording");
    const failure = await failureOf(
      new Guards([condition]).check(draftOf(streamOf([tokenOf("We help")])), () => {}),
    );
    expect(failure).toBeInstanceOf(DraftNotCompletedError);
    expect(emails).toEqual([]);
  });

  test("refuse a completed draft with no text, rather than pass it", async () => {
    const { condition, emails } = recordingCondition("recording");
    const seen: GuardsEvent[] = [];
    const failure = await failureOf(
      new Guards([condition]).check(draftOf(completedStreamOf()), (event) => seen.push(event)),
    );
    expect(failure).toBeInstanceOf(EmptyDraftError);
    expect(seen).toEqual([]);
    expect(emails).toEqual([]);
  });

  test("call every condition exactly once per draft", async () => {
    const first = recordingCondition("first");
    const second = recordingCondition("second", ["found"]);
    await eventsOfCheck(new Guards([first.condition, second.condition]), completedStreamOf("Hi."));
    expect([first.emails.length, second.emails.length]).toEqual([1, 1]);
  });

  test("fail the run with the name of a condition that raises, and emit no pass", async () => {
    const raising: Condition = {
      name: "raising",
      rule: "raising",
      check: async () => {
        throw new Error("the check itself broke");
      },
    };
    const seen: GuardsEvent[] = [];
    const failure = await failureOf(
      new Guards([recordingCondition("fine").condition, raising]).check(
        draftOf(completedStreamOf("We help.")),
        (event) => seen.push(event),
      ),
    );
    expect(failure).toBeInstanceOf(ConditionCouldNotRunError);
    expect(failure).toMatchObject({ condition: "raising" });
    expect((failure as Error).message).toContain("raising");
    expect(seen.map((event) => event.name)).not.toContain(EventName.GuardsPass);
    expect(seen.map((event) => event.name)).not.toContain(EventName.GuardsReject);
  });

  test("wait for a condition that answers late", async () => {
    vi.useFakeTimers();
    try {
      const late: Condition = {
        name: "late",
        rule: "late",
        check: (email) =>
          new Promise((resolve) =>
            setTimeout(() => resolve(verdictOf(late, [issueOf(late, email, "late")])), 1_000),
          ),
      };
      const checking = eventsOfCheck(new Guards([late]), completedStreamOf("We help."));
      await vi.advanceTimersByTimeAsync(1_000);
      const { seen, report } = await checking;
      expect(report.issues.map((issue) => issue.condition)).toEqual(["late"]);
      expect(seen.at(-1)?.name).toBe(EventName.GuardsReject);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the guards on a draft with the program's greeting and sign-off around it", () => {
  test("check the whole email, each part on a line of its own", async () => {
    const { condition, emails } = recordingCondition("recording");
    const frame = { opening: "Hi Jane,", closing: "Best,\nRaphie" };
    const draft = { number: 1, events: completedStreamOf("We help."), frame };
    await new Guards([condition]).check(draft, () => {});
    expect(emails).toEqual(["Hi Jane,\nWe help.\nBest,\nRaphie"]);
  });

  test("hand each condition the draft as the model wrote it, apart from the whole email", async () => {
    const drafts: string[] = [];
    const condition: Condition = {
      name: "reads the draft",
      rule: "the rule of the draft",
      async check(_email, draft) {
        drafts.push(draft);
        return verdictOf(condition, []);
      },
    };
    const frame = { opening: "Hi Jane,", closing: "Best,\nRaphie" };
    const draft = { number: 1, events: completedStreamOf("We ", "help."), frame };
    await new Guards([condition]).check(draft, () => {});
    expect(drafts).toEqual(["We help."]);
  });

  test("reject a draft whose first word repeats the greeting's", async () => {
    const frame = { opening: "Hi Jane,", closing: "" };
    const draft = { number: 1, events: completedStreamOf("Hi from Raphie."), frame };
    const report = await new Guards(BRIEF_CONDITIONS).check(draft, () => {});
    expect(report.issues.map((issue) => issue.condition)).toEqual(["no repeated first word"]);
    expect(report.email).toBe("Hi Jane,\nHi from Raphie.");
  });
});

describe("the conditions the guards run", () => {
  test("are the six the brief lists, and no others", () => {
    expect(BRIEF_CONDITIONS.map((condition) => condition.name)).toEqual([
      "no em dash",
      "no banned opener",
      "no fantastic",
      "one exclamation mark at most",
      "no repeated first word",
      "no long sentence",
    ]);
  });
});
