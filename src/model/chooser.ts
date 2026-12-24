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

/** A model by the names a run keeps of it: the provider's and the model's own. */
export interface ModelChoice {
  provider: string;
  model: string;
}

/** The model named is no longer offered by any provider the handler was given. */
export class ModelNotOfferedError extends Error {
  constructor(choice: ModelChoice) {
    super(`No provider offers the model ${choice.provider} ${choice.model} any more.`);
    this.name = "ModelNotOfferedError";
  }
}

/** Chooses one model, named in advance: the one a run first used, so a resume asks it again. */
export class NamedModelChooser implements ModelChooser {
  constructor(private readonly choice: ModelChoice) {}

  choose(candidates: readonly ModelCandidate[]): ModelCandidate {
    const named = candidates.find(
      ({ provider, model }) =>
        provider.name === this.choice.provider && model === this.choice.model,
    );
    if (named === undefined) throw new ModelNotOfferedError(this.choice);
    return named;
  }
}
