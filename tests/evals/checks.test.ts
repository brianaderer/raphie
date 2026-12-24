import { describe, expect, test } from "vitest";
import { Tone } from "../../src/agent/email-state.ts";
import { salutationFrame } from "../../src/agent/salutation.ts";
import { type CheckResult, checksOf, recordCheckOf } from "../../src/evals/checks.ts";

const INPUTS = {
  recipientName: "Jane Doe",
  companyName: "Riverline Sportsbook",
  companyDescription: "A sportsbook",
  tone: Tone.Direct,
};
const BODY =
  "Raphie takes on routine support work.\n\nRiverline sees many withdrawal questions.\n\nCould we talk next week?";

function emailOf(body: string, greeting = "Hi Jane,"): string {
  return `${greeting}\n\n${body}\n\nBest,\nRaphie`;
}

function check(name: string, results: CheckResult[]): CheckResult {
  const found = results.find((result) => result.name.startsWith(name));
  if (found === undefined) throw new Error(`no check named ${name}`);
  return found;
}

function checked(body: string, greeting?: string) {
  return checksOf({ email: emailOf(body, greeting), body, inputs: INPUTS });
}

function recipientCheck(recipientName: string, greeting: string): CheckResult {
  const email = {
    email: emailOf(BODY, greeting),
    body: BODY,
    inputs: { ...INPUTS, recipientName },
  };
  return check("C6", checksOf(email));
}

describe("the recipient's name (C6)", () => {
  test("passes when the greeting holds the first name", () => {
    expect(check("C6", checked(BODY)).passed).toBe(true);
  });

  test("fails when the greeting holds another name", () => {
    expect(check("C6", checked(BODY, "Hi Janet,")).passed).toBe(false);
  });

  test.each([
    ["Dr. Sarah Chen", "Hi Sarah,"],
    ["Ms. Lee", "Hi Ms. Lee,"],
    ["Prof. Dr. Hans Müller", "Hi Hans,"],
    ["Mr. and Mrs. Smith", "Hi Mr. and Mrs. Smith,"],
  ])(
    'passes for "%s" greeted "%s", as the program greets a name with a title',
    (name, greeting) => {
      expect(recipientCheck(name, greeting).passed).toBe(true);
    },
  );

  test("passes for the greeting the program itself writes", () => {
    const inputs = { ...INPUTS, recipientName: "Dr. Sarah Chen" };
    expect(recipientCheck(inputs.recipientName, salutationFrame(inputs).opening).passed).toBe(true);
  });

  test("fails when a name with a title is greeted by the title alone", () => {
    expect(recipientCheck("Dr. Sarah Chen", "Hi Dr.,")).toMatchObject({
      passed: false,
      detail: '"Sarah" not in "Hi Dr.,"',
    });
  });

  test("fails when a family name greeted with its title has lost the title", () => {
    expect(recipientCheck("Ms. Lee", "Hi Lee,").passed).toBe(false);
  });
});

describe("the company's name (C7)", () => {
  test("passes on the full name", () => {
    expect(check("C7", checked(BODY.replace("Riverline", "Riverline Sportsbook"))).passed).toBe(
      true,
    );
  });

  test("passes on the short form a person would use, its first word", () => {
    expect(check("C7", checked(BODY)).passed).toBe(true);
  });

  test("fails when only another company is named", () => {
    expect(check("C7", checked(BODY.replace("Riverline", "ApexPay"))).passed).toBe(false);
  });

  test("fails when the first word only begins another word", () => {
    expect(check("C7", checked(BODY.replace("Riverline", "Riverlines"))).passed).toBe(false);
  });
});

describe("the three paragraphs", () => {
  test("pass when the body has exactly three", () => {
    expect(check("three paragraphs", checked(BODY))).toMatchObject({
      passed: true,
      detail: "3 paragraphs",
    });
  });

  test.each([
    ["two", "One.\n\nTwo?"],
    ["four", "One.\n\nTwo.\n\nThree.\n\nFour?"],
  ])("fail with %s, saying how many", (_count, body) => {
    const result = check("three paragraphs", checked(body));
    expect(result.passed).toBe(false);
    expect(result.detail).toBe(`${body.split("\n\n").length} paragraphs`);
  });
});

describe("the closing question (a hint toward C10)", () => {
  test("passes when the body ends with a question", () => {
    expect(check("C10", checked(BODY)).passed).toBe(true);
  });

  test("fails when it ends with a statement", () => {
    expect(check("C10", checked(BODY.replace("?", "."))).passed).toBe(false);
  });
});

describe("no salutation from the model", () => {
  test("passes on a body of prose", () => {
    expect(check("no salutation", checked(BODY)).passed).toBe(true);
  });

  test("fails on a body that opens with its own greeting line", () => {
    expect(check("no salutation", checked(`Hello Jane,\n${BODY}`)).passed).toBe(false);
  });

  test("fails on a body that closes with its own sign-off", () => {
    expect(check("no salutation", checked(`${BODY}\nCheers,\nRaphie`)).passed).toBe(false);
  });

  test("fails on a body that closes with the sender's name alone", () => {
    expect(check("no salutation", checked(`${BODY}\nRaphie`)).passed).toBe(false);
  });
});

describe("the record is whole", () => {
  const stored = (step: string, outcome = "answered", requestKey = step) => ({
    step,
    outcome,
    requestKey,
  });

  test("passes with the helper's call and one answered writing call per draft", () => {
    const responses = [
      stored("hints"),
      stored("write", "answered", "a"),
      stored("write", "answered", "b"),
    ];
    expect(recordCheckOf(responses, 2).passed).toBe(true);
  });

  test("fails when a draft's writing call is missing", () => {
    expect(recordCheckOf([stored("hints"), stored("write")], 2).passed).toBe(false);
  });

  test("fails when the helper's call is missing", () => {
    expect(recordCheckOf([stored("write")], 1).passed).toBe(false);
  });
});
