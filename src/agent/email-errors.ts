import {
  type AttemptRecord,
  RequestBudgetSpentError,
  RequestRejectedError,
  RequestStreamBrokenError,
} from "../requester/requester.ts";
import type { RejectedDraft } from "./email-state.ts";

/**
 * The ways a run of the email graph ends without an email, each its own error so the command can
 * tell them apart (plans/02-command-line.md, Failures). Two more pass through unchanged:
 * `HelperUnavailableError` (src/helper/helper-client.ts), when the helper gave no usable answer
 * after its retries, and `ConditionCouldNotRunError` (src/guards/guards.ts), when a condition's
 * own code raised. A body that arrives with a greeting or a sign-off in it is not a
 * failure: it is a rejected draft, and the model is asked again.
 */

/** The model gave no draft: the requester gave up on it, after its retries. Carries every attempt. */
export class ModelFailedError extends Error {
  constructor(
    readonly draftNumber: number,
    readonly attempts: AttemptRecord[],
    cause: Error,
  ) {
    super(`The model did not write draft ${draftNumber}: ${cause.message}`, { cause });
    this.name = "ModelFailedError";
  }
}

/** The guards rejected the last draft allowed. No email is output; the last draft is not one. */
export class EveryDraftRejectedError extends Error {
  constructor(
    readonly lastDraft: RejectedDraft,
    readonly draftCount: number,
  ) {
    super(
      `All ${draftCount} drafts were rejected; draft ${lastDraft.number} broke ${lastDraft.issues.length} rule(s), so no email was written.`,
    );
    this.name = "EveryDraftRejectedError";
  }
}

/** The handler's failure as the graph reports it: a request the requester gave up on is the model's failure. */
export function asModelFailure(failure: unknown, draftNumber: number): unknown {
  const gaveUp =
    failure instanceof RequestRejectedError ||
    failure instanceof RequestBudgetSpentError ||
    failure instanceof RequestStreamBrokenError;
  if (!gaveUp) return failure;
  return new ModelFailedError(draftNumber, failure.attempts, failure);
}
