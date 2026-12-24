import type { ModelCandidate, ModelChooser } from "../../src/model/chooser.ts";
import { OpenAiProvider } from "../../src/model/providers/openai.ts";

/**
 * More than one model to choose from, so a test can tell which one a call went to: the OpenAI
 * provider, pointed at a local server, offering two models by name. The model's name is in the
 * body every call sends.
 */

export const FIRST_MODEL = "first-model";
export const SECOND_MODEL = "second-model";

export class TwoModelProvider extends OpenAiProvider {
  override readonly models = [FIRST_MODEL, SECOND_MODEL];
}

/** Chooses the last model offered, where the installed chooser takes the first. */
export class LastCandidateChooser implements ModelChooser {
  choose(candidates: readonly ModelCandidate[]): ModelCandidate {
    const last = candidates.at(-1);
    if (last === undefined) throw new Error("No candidate was offered.");
    return last;
  }
}
