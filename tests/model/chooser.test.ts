import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  FirstCandidateChooser,
  type ModelCandidate,
  type ModelChooser,
  NoModelAvailableError,
} from "../../src/model/chooser.ts";
import type { ModelProvider } from "../../src/model/provider.ts";
import { ModelCallTally } from "../../src/model/tally.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

let folder: string;
let tally: ModelCallTally;

beforeEach(() => {
  folder = createScratchFolder("chooser");
  tally = new ModelCallTally({ directory: folder });
});

afterEach(() => {
  removeScratchFolder(folder);
});

const candidate = {
  provider: { name: "openai" } as ModelProvider,
  model: "model-a",
} satisfies ModelCandidate;

const chooser: ModelChooser = new FirstCandidateChooser();

describe("the installed chooser", () => {
  test("returns the one candidate", () => {
    expect(chooser.choose([candidate], tally)).toBe(candidate);
  });

  test("raises when there is none", () => {
    expect(() => chooser.choose([], tally)).toThrow(NoModelAvailableError);
  });
});
