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

  test.each([
    ["Jane Doe", "Hi Jane,"],
    ["Mary Ann Smith", "Hi Mary,"],
    ["Jane", "Hi Jane,"],
  ])('for "%s" is "%s"', (recipientName, greeting) => {
    expect(linesOf(withSalutation(BODY, { ...DIRECT, recipientName }))[0]).toBe(greeting);
  });
});

describe("the greeting, for a name typed with a title", () => {
  const greetingFor = (recipientName: string) =>
    linesOf(withSalutation(BODY, { ...DIRECT, recipientName }))[0];

  test("skips the title when a first name and more follow it", () => {
    expect(greetingFor("Dr. Sarah Chen")).toBe("Hi Sarah,");
  });

  test("keeps the title when one word follows it, since that word is not a first name", () => {
    expect(greetingFor("Ms. Lee")).toBe("Hi Ms. Lee,");
  });

  test("knows a title whatever its capitals", () => {
    expect(greetingFor("  dr.  Sarah Chen ")).toBe("Hi Sarah,");
  });

  test("is the title when nothing follows it", () => {
    expect(greetingFor("Dr.")).toBe("Hi Dr.,");
  });

  test("skips a run of titles when a first name and more follow it", () => {
    expect(greetingFor("Prof. Dr. Hans Müller")).toBe("Hi Hans,");
  });

  test("keeps a run of titles when one word follows it", () => {
    expect(greetingFor("Prof. Dr. Müller")).toBe("Hi Prof. Dr. Müller,");
  });

  test.each(["Mr. and Mrs. Smith", "Mr. & Mrs. Smith", "Dr. AND Mrs. Jo Smith"])(
    'greets a couple, "%s", by the name as typed',
    (recipientName) => {
      expect(greetingFor(recipientName)).toBe(`Hi ${recipientName},`);
    },
  );

  test("greets a couple by the typed name with the space around its words tidied", () => {
    expect(greetingFor("  Mr.  and Mrs. Smith ")).toBe("Hi Mr. and Mrs. Smith,");
  });

  test('takes "and" for a first name when no title is before it', () => {
    expect(greetingFor("And Then Some")).toBe("Hi And,");
  });

  test.each([
    ["Dr Sarah Chen", "Hi Sarah,"],
    ["Ms Lee", "Hi Ms Lee,"],
    ["Prof Dr. Hans Müller", "Hi Hans,"],
    ["Mr and Mrs Smith", "Hi Mr and Mrs Smith,"],
    ["Dr", "Hi Dr,"],
  ])('knows a title typed without its full stop: "%s" is "%s"', (recipientName, greeting) => {
    expect(greetingFor(recipientName)).toBe(greeting);
  });

  test.each([
    ["Drew Barry", "Hi Drew,"],
    ["Missy Elliott", "Hi Missy,"],
    ["Sir Ian McKellen", "Hi Sir,"],
    ["Major Tom", "Hi Major,"],
  ])(
    'takes a first word that is not a known title for the first name: "%s" is "%s"',
    (recipientName, greeting) => {
      expect(greetingFor(recipientName)).toBe(greeting);
    },
  );

  test("is the run of titles when nothing follows it", () => {
    expect(greetingFor("Prof. Dr.")).toBe("Hi Prof. Dr.,");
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
