import { describe, expect, test } from "vitest";
import { type EmailState, Tone } from "../../../src/agent/email-state.ts";
import { alertSegment } from "../../../src/agent/prompt/alert.ts";
import { backgroundSegment } from "../../../src/agent/prompt/background.ts";
import { companyInfoSegment } from "../../../src/agent/prompt/company-info.ts";
import { emailFormSegment } from "../../../src/agent/prompt/email-form.ts";
import { buildEmailPrompt } from "../../../src/agent/prompt/email-prompt.ts";
import { identitySegment } from "../../../src/agent/prompt/identity.ts";
import { instructionSegment } from "../../../src/agent/prompt/instruction.ts";
import { toneSegment } from "../../../src/agent/prompt/tone.ts";
import { turnHistorySegment } from "../../../src/agent/prompt/turn-history.ts";
import { voiceSegment } from "../../../src/agent/prompt/voice.ts";
import { afterDrafts, CONFIDENCE_LINES, draft, firstDraftState, issue } from "./email-states.ts";

/** The caching decisions of plans/10-agent.md, one test each, and the order they rest on. */

const build = (state: EmailState) => buildEmailPrompt(state, CONFIDENCE_LINES);

const OTHER_COMPANY: EmailState = firstDraftState({
  inputs: {
    recipientName: "Mina Hart",
    companyName: "Harbourline Casino",
    companyDescription: "A casino operator with slow identity checks",
    tone: Tone.Warm,
  },
  helper: { kind: "failed", reason: "503" },
});

const OTHER_COMPANY_DIRECT: EmailState = {
  ...OTHER_COMPANY,
  inputs: { ...OTHER_COMPANY.inputs, tone: Tone.Direct },
};

const FIRST = draft(1, issue("rule A", "place A"), issue("rule B", "place B"));
const SECOND = draft(2, issue("rule C", "place C"));

function positionsIn(text: string, parts: string[]): number[] {
  return parts.map((part) => text.indexOf(part.trim()));
}

function isAscending(positions: number[]): boolean {
  return positions.every((position, index) => position > (positions[index - 1] ?? -1));
}

describe("the order the segments are sent in", () => {
  test("the instructions are identity, voice, email_form, background, then instruction", () => {
    const state = firstDraftState();
    const { instructions } = build(state);
    const segments = [
      identitySegment,
      voiceSegment,
      emailFormSegment,
      backgroundSegment,
      instructionSegment,
    ];
    expect(
      isAscending(
        positionsIn(
          instructions,
          segments.map((segment) => segment(state)),
        ),
      ),
    ).toBe(true);
  });

  test("the input is tone, company_info, turn_history, then alert, which is last", () => {
    const state = afterDrafts(FIRST, SECOND);
    const { input } = build(state);
    const parts = [
      toneSegment(state),
      companyInfoSegment(state, CONFIDENCE_LINES),
      turnHistorySegment(state),
      alertSegment(state),
    ];
    expect(isAscending(positionsIn(input, parts))).toBe(true);
    expect(input.endsWith(alertSegment(state).trim())).toBe(true);
  });

  test("an empty segment leaves no trace: a first draft's input ends with company_info", () => {
    const state = firstDraftState();
    expect(build(state).input.endsWith(companyInfoSegment(state, CONFIDENCE_LINES).trim())).toBe(
      true,
    );
  });

  test("the empty tools segment leaves no trace: the instructions end with instruction", () => {
    const state = firstDraftState();
    expect(build(state).instructions.endsWith(instructionSegment(state).trim())).toBe(true);
  });
});

describe("the caching decisions", () => {
  test("every email request names the same kind, the one a caching provider groups it by", () => {
    expect(build(firstDraftState()).kind).toBe("email-draft");
    expect(build(afterDrafts(FIRST)).kind).toBe("email-draft");
  });

  test("the instructions sent for two different runs are byte-identical", () => {
    expect(build(afterDrafts(FIRST)).instructions).toBe(build(OTHER_COMPANY).instructions);
  });

  test("the input begins with tone", () => {
    const state = firstDraftState();
    expect(build(state).input.startsWith(toneSegment(state).trim())).toBe(true);
  });

  test("two runs of the same tone share everything before company_info", () => {
    const state = firstDraftState();
    const companyStart = build(state).input.indexOf(
      companyInfoSegment(state, CONFIDENCE_LINES).trim(),
    );
    expect(companyStart).toBeGreaterThan(0);
    expect(build(OTHER_COMPANY_DIRECT).input.slice(0, companyStart)).toBe(
      build(state).input.slice(0, companyStart),
    );
  });

  test("the second draft's request is the first's, byte for byte, up to where turn_history begins", () => {
    const first = build(firstDraftState());
    const second = build(afterDrafts(FIRST));
    expect(second.instructions).toBe(first.instructions);
    expect(second.input.slice(0, first.input.length)).toBe(first.input);
  });

  test("the third draft's request is the second's, byte for byte, up to where the second's history ends", () => {
    const secondState = afterDrafts(FIRST);
    const second = build(secondState).input;
    const history = turnHistorySegment(secondState).trim();
    const historyEnd = second.indexOf(history) + history.length;
    expect(build(afterDrafts(FIRST, SECOND)).input.slice(0, historyEnd)).toBe(
      second.slice(0, historyEnd),
    );
  });

  test("no input value appears in the instructions", () => {
    const hints = {
      vertical: "quasar_markets",
      companyType: "zeta_kind",
      operatingRegions: ["Atlantis"],
      supportMotion: "tidal_flow",
      kycAmlIntensity: "severe_grade",
      confidence: 0.9,
    };
    const state = { ...afterDrafts(FIRST), helper: { kind: "answered" as const, hints } };
    const { instructions } = build(state);
    const { recipientName, companyName, companyDescription } = state.inputs;
    const values = [
      recipientName,
      companyName,
      companyDescription,
      FIRST.text,
      "rule A",
      "place A",
    ];
    const hintWords = ["quasar markets", "zeta kind", "Atlantis", "tidal flow", "severe grade"];
    expect(build(state).input).toContain(hintWords[0]);
    for (const value of [...values, ...hintWords]) expect(instructions).not.toContain(value);
  });
});
