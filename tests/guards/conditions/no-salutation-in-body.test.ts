import { describe, expect, test } from "vitest";
import { noSalutationInBody } from "../../../src/guards/conditions/no-salutation-in-body.ts";

const SENDER = "Raphie";
const condition = noSalutationInBody(SENDER);
const BODY = "First paragraph of the body.\n\nSecond paragraph, which asks for a call?";
const FRAMED = (body: string) => `Hi Alex,\n${body}\nBest,\n${SENDER}`;

/** The condition as the guards run it: the whole email, and the body the model wrote. */
function checkBody(body: string) {
  return condition.check(FRAMED(body), body);
}

describe("no salutation in the body", () => {
  test("passes a body of prose, though the whole email has the program's greeting and sign-off", async () => {
    expect((await checkBody(BODY)).passed).toBe(true);
  });

  test("passes a body whose sentences hold commas inside them", async () => {
    const body = "We help, quietly, with tickets.\n\nWould a call, next month, suit you?";
    expect((await checkBody(body)).passed).toBe(true);
  });

  test.each([
    ["opens with a greeting line", `Hello Alex,\n\n${BODY}`, "Hello Alex,"],
    ["closes with a sign-off and a name", `${BODY}\n\nCheers,\nSam`, "Cheers,"],
    ["closes with a sign-off alone", `${BODY}\n\nKind regards,`, "Kind regards,"],
    ["closes with the sender's name", `${BODY}\n\n${SENDER}`, SENDER],
  ])("fails a body that %s, quoting that line", async (_case, body, line) => {
    const verdict = await checkBody(body);
    expect(verdict.passed).toBe(false);
    expect(verdict.issues).toEqual([
      expect.objectContaining({ condition: "no salutation in the body", excerpt: line }),
    ]);
  });

  test("a body with both a greeting and a sign-off has one issue for each", async () => {
    const verdict = await checkBody(`Hello Alex,\n\n${BODY}\n\nCheers,\nSam`);
    expect(verdict.issues.map((issue) => issue.excerpt)).toEqual(["Hello Alex,", "Cheers,"]);
  });
});
