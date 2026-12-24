import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { Tone } from "../../src/agent/email-state.ts";
import { chosenCases, readCases, UnknownCaseError } from "../../src/evals/cases.ts";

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

describe("the answer the helper's stand-in plays for a case", () => {
  test("is named by every case, and is a scenario the stand-in has", () => {
    expect(cases.map((each) => [each.name, each.helperScenario])).toEqual([
      ["brief-operator", "high-confidence"],
      ["brief-payments", "low-confidence"],
      ["not-an-operator", "low-confidence"],
      ["operator-warm", "high-confidence"],
      ["payments-direct", "low-confidence"],
      ["thin-description", "low-confidence"],
    ]);
  });

  function folderWithACaseNaming(helperScenario: string | undefined): string {
    const folder = createScratchFolder("cases");
    const { inputs } = cases[0] as { inputs: object };
    const written = { why: "A case written by a test.", inputs, helperScenario };
    writeFileSync(join(folder, "written-by-a-test.json"), JSON.stringify(written));
    return folder;
  }

  test("may be the modelled scenario", () => {
    const folder = folderWithACaseNaming("modelled");
    expect(readCases(folder).map((each) => each.helperScenario)).toEqual(["modelled"]);
    removeScratchFolder(folder);
  });

  test.each([
    ["names no scenario", undefined],
    ["names something that is no scenario", "sideways"],
  ])("a case file that %s is refused, saying which scenarios there are", (_what, named) => {
    const folder = folderWithACaseNaming(named);
    expect(() => readCases(folder)).toThrow(/helperScenario.*high-confidence.*modelled/s);
    removeScratchFolder(folder);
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
