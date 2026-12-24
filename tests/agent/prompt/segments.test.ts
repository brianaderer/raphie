import { describe, expect, test } from "vitest";
import { HintTreatment } from "../../../src/agent/confidence.ts";
import { type EmailState, Tone } from "../../../src/agent/email-state.ts";
import { alertSegment } from "../../../src/agent/prompt/alert.ts";
import { backgroundSegment } from "../../../src/agent/prompt/background.ts";
import { companyInfoSegment } from "../../../src/agent/prompt/company-info.ts";
import { identitySegment } from "../../../src/agent/prompt/identity.ts";
import { instructionSegment } from "../../../src/agent/prompt/instruction.ts";
import { toneSegment, toneText } from "../../../src/agent/prompt/tone.ts";
import { turnHistorySegment } from "../../../src/agent/prompt/turn-history.ts";
import { voiceSegment } from "../../../src/agent/prompt/voice.ts";
import { AVAILABLE_TOOLS, toolsSegment } from "../../../src/agent/tools/tools.ts";
import {
  afterDrafts,
  answered,
  BROAD_HINT_WORDS,
  draft,
  firstDraftState,
  HINT_WORDS,
  HINTS,
  issue,
  SPECIFIC_HINT_WORDS,
  withConfidence,
} from "./email-states.ts";

const companyInfo = (state: EmailState) => companyInfoSegment(state);

const SEGMENTS_FROM_STATE: [string, (state: EmailState) => string][] = [
  ["identity", identitySegment],
  ["voice", voiceSegment],
  ["background", backgroundSegment],
  ["instruction", instructionSegment],
  ["tone", toneSegment],
  ["company_info", companyInfo],
  ["turn_history", turnHistorySegment],
  ["alert", alertSegment],
];
const FIXED_SEGMENTS = SEGMENTS_FROM_STATE.filter(([name]) =>
  ["identity", "voice", "background", "instruction"].includes(name),
);

const ANOTHER_RUN: EmailState = {
  inputs: {
    recipientName: "Ola",
    companyName: "Northfield Slots",
    companyDescription: "An online casino with bonus disputes",
    tone: Tone.Warm,
  },
  helper: { kind: "failed", reason: "503 on every attempt" },
  drafts: [draft(1, issue("rule one", "here")), draft(2, issue("rule two", "there"))],
};

describe("every segment", () => {
  test.each(SEGMENTS_FROM_STATE)("%s is built from the state alone", (_name, segment) => {
    expect(segment(afterDrafts(draft(1, issue("r", "l"))))).toBe(
      segment(afterDrafts(draft(1, issue("r", "l")))),
    );
  });
});

describe("a fixed segment", () => {
  test.each(FIXED_SEGMENTS)(
    "%s is the same for another company, tone and history",
    (_name, segment) => {
      expect(segment(ANOTHER_RUN)).toBe(segment(firstDraftState()));
    },
  );

  test.each(FIXED_SEGMENTS)("%s is not empty", (_name, segment) => {
    expect(segment(firstDraftState()).length).toBeGreaterThan(0);
  });

  test.each(FIXED_SEGMENTS)("%s carries no layout comment", (_name, segment) => {
    expect(segment(firstDraftState())).not.toContain("<!--");
  });
});

describe("tone", () => {
  const toneOf = (tone: Tone) =>
    toneSegment(firstDraftState({ inputs: { ...firstDraftState().inputs, tone } }));

  test("differs between direct and warm", () => {
    expect(toneOf(Tone.Direct)).not.toBe(toneOf(Tone.Warm));
  });

  test.each([Tone.Direct, Tone.Warm])(
    "the text of %s, named alone, is the segment a run of that tone is sent",
    (tone) => {
      expect(toneText(tone)).toBe(toneOf(tone));
    },
  );

  test("is one of exactly two texts, whatever else the state holds", () => {
    const texts = new Set([
      toneOf(Tone.Direct),
      toneOf(Tone.Warm),
      toneSegment(ANOTHER_RUN),
      toneSegment(afterDrafts(draft(1))),
    ]);
    expect(texts.size).toBe(2);
  });
});

describe("company_info", () => {
  const occurrences = (text: string, part: string) => text.split(part).length - 1;

  test("holds the three things the person typed, each once", () => {
    const state = firstDraftState();
    const text = companyInfo(state);
    for (const typed of [
      state.inputs.recipientName,
      state.inputs.companyName,
      state.inputs.companyDescription,
    ]) {
      expect(occurrences(text, typed)).toBe(1);
    }
  });

  test("gives every hint, in plain words, above the upper line", () => {
    const text = companyInfo(withConfidence(0.85));
    for (const words of Object.values(HINT_WORDS)) expect(text).toContain(words);
  });

  test("never shows the helper's codes or the confidence", () => {
    const text = companyInfo(withConfidence(0.85));
    for (const code of ["igaming", "b2b_platform", "high_volume", "0.85", "true"]) {
      expect(text).not.toContain(code);
    }
  });

  test("gives only the two broad hints between the lines", () => {
    const text = companyInfo(withConfidence(0.5));
    for (const words of BROAD_HINT_WORDS) expect(text).toContain(words);
    for (const words of SPECIFIC_HINT_WORDS) expect(text).not.toContain(words);
  });

  test("gives no hint below the lower line", () => {
    const text = companyInfo(withConfidence(0.3));
    for (const words of Object.values(HINT_WORDS)) expect(text).not.toContain(words);
  });

  test("exactly on the upper line counts as above it", () => {
    expect(companyInfo(withConfidence(0.7))).toBe(companyInfo(withConfidence(0.85)));
  });

  test("exactly on the lower line counts as above it", () => {
    expect(companyInfo(withConfidence(0.4))).toBe(companyInfo(withConfidence(0.5)));
  });

  test("just under a line counts as below it", () => {
    expect(companyInfo(withConfidence(0.69))).toBe(companyInfo(withConfidence(0.5)));
    expect(companyInfo(withConfidence(0.39))).toBe(companyInfo(withConfidence(0.1)));
  });

  test("follows the treatment stored with the hints, not the lines of the moment", () => {
    const helper = { kind: "answered" as const, hints: HINTS, treatment: HintTreatment.LikelyKind };
    expect(companyInfo(firstDraftState({ helper }))).toBe(companyInfo(withConfidence(0.5)));
  });

  test("the three treatments give three different texts", () => {
    const texts = new Set([0.85, 0.5, 0.1].map((value) => companyInfo(withConfidence(value))));
    expect(texts.size).toBe(3);
  });

  test("when the helper failed, it says nothing else is known, as below the lower line", () => {
    const failed = firstDraftState({ helper: { kind: "failed", reason: "503 three times" } });
    expect(companyInfo(failed)).toBe(companyInfo(withConfidence(0.1)));
    expect(companyInfo(failed)).not.toContain("503");
  });

  test.each([
    ["missing", undefined],
    ["below 0", -0.2],
    ["above 1", 1.5],
    ["not a number", Number.NaN],
  ])("a confidence that is %s is treated as the lowest", (_case, confidence) => {
    expect(companyInfo(withConfidence(confidence))).toBe(companyInfo(withConfidence(0.1)));
  });

  test("a hint the helper did not return is left out together with its label", () => {
    const { supportMotion: _left, ...withoutIt } = firstDraftStateHints();
    const text = companyInfo(firstDraftState({ helper: answered(withoutIt) }));
    const full = companyInfo(withConfidence(0.85));
    expect(text).not.toContain(HINT_WORDS.supportMotion);
    expect(full.split("\n").length - text.split("\n").length).toBe(1);
  });

  test("a hint the helper says is unknown is left out as one it did not return", () => {
    const hints = { ...firstDraftStateHints(), supportMotion: "unknown" };
    const { supportMotion: _left, ...withoutIt } = firstDraftStateHints();
    expect(companyInfo(firstDraftState({ helper: answered(hints) }))).toBe(
      companyInfo(firstDraftState({ helper: answered(withoutIt) })),
    );
  });

  test("a treatment left with no hint to give says nothing else is known", () => {
    const hints = { vertical: "unknown", companyType: "unknown", confidence: 0.5 };
    expect(companyInfo(firstDraftState({ helper: answered(hints) }))).toBe(
      companyInfo(withConfidence(0.1)),
    );
  });
});

function firstDraftStateHints() {
  const { helper } = firstDraftState();
  if (helper.kind !== "answered") throw new Error("the first-draft state has hints");
  return helper.hints;
}

describe("background", () => {
  test("is the same whatever the company, the hints or the confidence", () => {
    const texts = new Set([
      backgroundSegment(withConfidence(0.85)),
      backgroundSegment(withConfidence(0.1)),
      backgroundSegment(ANOTHER_RUN),
    ]);
    expect(texts.size).toBe(1);
  });

  test("holds a part on the industry under its own heading, after the part on Raphie, the same on every run", () => {
    const text = backgroundSegment(firstDraftState());
    const subHeadings = text.split("\n").filter((line) => line.startsWith("### "));
    const partOnRaphie = text.slice(0, text.indexOf("\n### "));
    expect(subHeadings.some((heading) => /industry/i.test(heading))).toBe(true);
    expect(partOnRaphie).toContain("Raphie");
    expect(backgroundSegment(ANOTHER_RUN)).toBe(text);
  });
});

describe("turn_history", () => {
  test("is empty for a first draft", () => {
    expect(turnHistorySegment(firstDraftState())).toBe("");
  });

  test("after one rejection holds that draft whole, and not its issues", () => {
    const first = draft(1, issue("the first rule", "the first place"));
    const text = turnHistorySegment(afterDrafts(first));
    expect(text).toContain(first.text);
    expect(text).not.toContain("the first rule");
    expect(text).not.toContain("the first place");
  });

  test("after two holds both drafts, oldest first, and the first one's issues", () => {
    const first = draft(1, issue("rule A", "place A"), issue("rule B", "place B"));
    const second = draft(2, issue("rule C", "place C"));
    const text = turnHistorySegment(afterDrafts(first, second));
    expect(text.indexOf(first.text)).toBeGreaterThan(-1);
    expect(text.indexOf(second.text)).toBeGreaterThan(text.indexOf(first.text));
    for (const part of ["rule A", "place A", "rule B", "place B"]) expect(text).toContain(part);
    expect(text).not.toContain("rule C");
  });

  test("the first draft's issues come after its text and before the second draft", () => {
    const first = draft(1, issue("rule A", "place A"));
    const second = draft(2, issue("rule C", "place C"));
    const text = turnHistorySegment(afterDrafts(first, second));
    expect(text.indexOf("rule A")).toBeGreaterThan(text.indexOf(first.text));
    expect(text.indexOf("rule A")).toBeLessThan(text.indexOf(second.text));
  });

  test("a draft's text is sent as streamed, braces and markup included", () => {
    const raw = { number: 1, text: "Odd {recipient_name} <b> & text", issues: [] };
    expect(turnHistorySegment(afterDrafts(raw))).toContain(raw.text);
  });
});

describe("alert", () => {
  test("is absent for a first draft", () => {
    expect(alertSegment(firstDraftState())).toBe("");
  });

  test("after a rejection holds every issue of that draft", () => {
    const first = draft(1, issue("rule A", "place A"), issue("rule B", "place B"));
    const text = alertSegment(afterDrafts(first));
    for (const part of ["rule A", "place A", "rule B", "place B"]) expect(text).toContain(part);
  });

  test("holds the latest draft's issues and none of an earlier one", () => {
    const first = draft(1, issue("rule A", "place A"));
    const second = draft(2, issue("rule C", "place C"));
    const text = alertSegment(afterDrafts(first, second));
    expect(text).toContain("rule C");
    expect(text).toContain("place C");
    expect(text).not.toContain("rule A");
    expect(text).not.toContain("place A");
  });

  test("names the latest draft by its number", () => {
    expect(alertSegment(afterDrafts(draft(1, issue("r", "l")), draft(7, issue("r", "l"))))).toMatch(
      /\b7\b/,
    );
  });
});

describe("tools", () => {
  test("is empty while the list of tools is empty", () => {
    expect(AVAILABLE_TOOLS).toEqual([]);
    expect(toolsSegment(AVAILABLE_TOOLS)).toBe("");
  });
});
