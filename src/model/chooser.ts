import type { ModelProvider } from "./provider.ts";
import type { ModelCallTally } from "./tally.ts";

export interface ModelCandidate {
  provider: ModelProvider;
  model: string;
}

/**
 * Decides which model answers a request. It is given the tally so that a chooser can decide on
 * speed and failures; rotating on those figures is a new chooser, and no other code changes.
 */
export interface ModelChooser {
  choose(candidates: readonly ModelCandidate[], tally: ModelCallTally): ModelCandidate;
}

export class NoModelAvailableError extends Error {
  constructor() {
    super("No model is available: no provider was given, or none lists a model.");
    this.name = "NoModelAvailableError";
  }
}

/** The installed chooser. With one provider and one model there is nothing to weigh. */
export class FirstCandidateChooser implements ModelChooser {
  choose(candidates: readonly ModelCandidate[]): ModelCandidate {
    const [first] = candidates;
    if (!first) throw new NoModelAvailableError();
    return first;
  }
}
