import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Tone } from "../../src/agent/email-state.ts";
import {
  chosenCases,
  readCases,
  UnknownCaseError,
  UnknownScenarioError,
} from "../../src/evals/cases.ts";
import { StubScenario } from "../../src/helper-stub/helper-stub.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

const BRIEF = readFileSync(new URL("../../docs/challenge-brief.md", import.meta.url), "utf8");

/** The example's output email as the brief quotes it, its "> " marks taken off. */
function briefExampleEmail(heading: string): string {
  const section = BRIEF.slice(BRIEF.indexOf(heading));
  const quoted = section.slice(section.indexOf("**Output Email**")).split("\n").slice(2);
  const lines = quoted.slice(
    0,
    quoted.findIndex((line) => !line.startsWith(">")),
  );
  return unwrapped(lines.map((line) => line.replace(/^> ?/, "")).join("\n"));
}

/** The brief wraps each paragraph over several lines; the sample holds each on one, but the sign-off. */
function unwrapped(email: string): string {
  const paragraphs = email.split("\n\n");
  const signOff = paragraphs.pop();
  return [...paragraphs.map((paragraph) => paragraph.replaceAll("\n", " ")), signOff].join("\n\n");
}

const cases = readCases();
const caseNamed = (name: string) => cases.find((each) => each.name === name);

describe("the brief's two examples", () => {
  test("are cases, with the brief's own inputs", () => {
    expect(caseNamed("brief-operator")?.inputs).toEqual({
      recipientName: "Jane Doe",
      companyName: "Riverline Sportsbook",
      companyDescription:
        "A sportsbook operator with high withdrawal volume, KYC questions, promo eligibility disputes, and periodic support spikes on big game days",
      tone: Tone.Direct,
    });
    expect(caseNamed("brief-payments")?.inputs).toMatchObject({
      companyName: "ApexPay Gaming",
      tone: Tone.Warm,
    });
  });

  test.each([
    ["brief-operator", "### Example #1"],
    ["brief-payments", "### Example #2"],
  ])("%s's sample is the brief's output email, word for word", (name, heading) => {
    expect(caseNamed(name)?.sample?.email).toBe(briefExampleEmail(heading));
  });

  test("each sample's body is its three paragraphs, without the greeting and the sign-off", () => {
    const body = caseNamed("brief-operator")?.sample?.body ?? "";
    expect(body.split("\n\n")).toHaveLength(3);
    expect(body.startsWith("I'm reaching out from Raphie.")).toBe(true);
    expect(body.endsWith("useful?")).toBe(true);
  });
});

describe("a case that names a scenario of the helper's stand-in", () => {
  let folder: string;

  beforeEach(() => {
    folder = createScratchFolder("cases");
  });

  afterEach(() => removeScratchFolder(folder));

  test("carries the scenario it names", () => {
    expect(caseNamed("thin-description")?.helperStub).toBe(StubScenario.LowConfidence);
  });

  test("a case that names none carries none", () => {
    expect(caseNamed("brief-operator")).not.toHaveProperty("helperStub");
  });

  test("a scenario that does not exist is refused, naming the case and the scenarios there are", () => {
    const inputs = {
      recipientName: "A",
      companyName: "B",
      companyDescription: "C",
      tone: "direct",
    };
    const file = { why: "w", inputs, helperStub: "half-confidence" };
    writeFileSync(join(folder, "made-up.json"), JSON.stringify(file));
    const read = () => readCases(folder);
    expect(read).toThrow(UnknownScenarioError);
    expect(read).toThrow(/made-up.*half-confidence.*as-specified.*low-confidence/s);
  });
});

describe("choosing cases", () => {
  test("every case when none is named", () => {
    expect(chosenCases(cases, undefined)).toEqual(cases);
  });

  test("exactly the named ones, in the order named", () => {
    const chosen = chosenCases(cases, ["brief-payments", "brief-operator"]);
    expect(chosen.map((each) => each.name)).toEqual(["brief-payments", "brief-operator"]);
  });

  test("an unknown name is refused, listing the names there are", () => {
    const choose = () => chosenCases(cases, ["brief-operatr"]);
    expect(choose).toThrow(UnknownCaseError);
    expect(choose).toThrow(/brief-operatr.*brief-operator/s);
  });
});
