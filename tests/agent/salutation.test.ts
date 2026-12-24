import { describe, expect, test } from "vitest";
import { Tone } from "../../src/agent/email-state.ts";
import {
  SalutationInBodyError,
  salutationFrame,
  withSalutation,
} from "../../src/agent/salutation.ts";

const BODY = "First paragraph of the body.\n\nSecond paragraph, which asks for a call?";
const DIRECT = { recipientName: "Alex Gould", tone: Tone.Direct };
const WARM = { recipientName: "Alex Gould", tone: Tone.Warm };

const linesOf = (email: string) => email.split("\n");

describe("the greeting", () => {
  test('is "Hi", the first name and a comma, on a line of its own', () => {
    expect(linesOf(withSalutation(BODY, DIRECT))[0]).toBe("Hi Alex,");
  });

  test("for a name of one word is that word", () => {
    expect(linesOf(withSalutation(BODY, { ...DIRECT, recipientName: "Priya" }))[0]).toBe(
      "Hi Priya,",
    );
  });

  test("for a name of several words is the first of them", () => {
    const inputs = { ...DIRECT, recipientName: "  Maria  de la Cruz " };
    expect(linesOf(withSalutation(BODY, inputs))[0]).toBe("Hi Maria,");
  });
});

describe("the sign-off", () => {
  test('is "Best," then "Raphie" for the direct tone', () => {
    expect(linesOf(withSalutation(BODY, DIRECT)).slice(-2)).toEqual(["Best,", "Raphie"]);
  });

  test('is "Warm regards," then "Raphie" for the warm tone', () => {
    expect(linesOf(withSalutation(BODY, WARM)).slice(-2)).toEqual(["Warm regards,", "Raphie"]);
  });
});

describe("the email", () => {
  test("is the greeting, the body and the sign-off, each apart by a blank line", () => {
    expect(withSalutation(BODY, DIRECT)).toBe(`Hi Alex,\n\n${BODY}\n\nBest,\nRaphie`);
  });

  test("changes nothing of the body but the space around it", () => {
    expect(withSalutation(`\n  ${BODY}  \n\n`, DIRECT)).toContain(`\n\n${BODY}\n\n`);
  });

  test("has no subject line: the greeting is its first line", () => {
    expect(withSalutation(BODY, WARM).startsWith("Hi ")).toBe(true);
  });
});

describe("a body that already has a salutation", () => {
  test.each([
    ["opens with a greeting line", `Hello Alex,\n\n${BODY}`],
    ["closes with a sign-off and a name", `${BODY}\n\nCheers,\nSam`],
    ["closes with a sign-off alone", `${BODY}\n\nKind regards,`],
    ["closes with the sender's name", `${BODY}\n\nRaphie`],
  ])("is refused when it %s, and not doubled", (_case, body) => {
    expect(() => withSalutation(body, DIRECT)).toThrow(SalutationInBodyError);
  });

  test("a body whose sentences hold commas inside them is not refused", () => {
    const body = "We help, quietly, with tickets.\n\nWould a call, next month, suit you?";
    expect(() => withSalutation(body, DIRECT)).not.toThrow();
  });
});

describe("the frame the guards are handed", () => {
  test("is the greeting and the sign-off the email is given", () => {
    const { opening, closing } = salutationFrame(WARM);
    expect(withSalutation(BODY, WARM)).toBe([opening, BODY, closing].join("\n\n"));
  });

  test("opens with the greeting and closes with the sign-off for the tone", () => {
    expect(salutationFrame(DIRECT)).toEqual({ opening: "Hi Alex,", closing: "Best,\nRaphie" });
  });
});
