import { EveryDraftRejectedError, ModelFailedError } from "../agent/email-errors.ts";
import type { WrittenEmail } from "../agent/email-graph.ts";
import type { AlignmentScore } from "../guards/alignment.ts";
import { ConditionCouldNotRunError } from "../guards/guards.ts";
import { HelperAnswerUnreadableError, HelperUnavailableError } from "../helper/helper-client.ts";
import { withSecretValuesRemoved } from "../logger/secrets.ts";
import { ModelAnswerEmptyError } from "../model/handler.ts";
import { printRequestFailure } from "./attempts.ts";

/**
 * How a run of write-email ends, as the person sees it (plans/02-command-line.md, Failures): the
 * email alone on standard output, once; everything else on standard error. What the model wrote
 * is printed with the program's secret values removed, since a model can repeat a key it was shown.
 */

const DECIMAL_PLACES = 3;

export function showEmail(written: WrittenEmail, secretValues: readonly string[]): void {
  process.stdout.write(`${withSecretValuesRemoved(written.email, secretValues)}\n`);
  console.error(alignmentLine(written.alignment));
}

function alignmentLine(score: AlignmentScore): string {
  if (score.kind === "unavailable") return `Alignment: no score, because ${score.reason}.`;
  const tone = score.toneAlignment.toFixed(DECIMAL_PLACES);
  const correlation = score.inputOutputCorrelation.toFixed(DECIMAL_PLACES);
  return `Alignment, reported only and rejecting nothing: tone alignment ${tone}, input-output correlation ${correlation} (${score.embeddingModel}).`;
}

/** Shows a way the graph ends without an email; raises anything else, which is the program's fault. */
export function showFailure(
  failure: unknown,
  runKey: string,
  secretValues: readonly string[],
): void {
  if (failure instanceof EveryDraftRejectedError) {
    showEveryDraftRejected(failure, secretValues);
    return;
  }
  if (failure instanceof HelperUnavailableError) showHelperUnavailable(failure, secretValues);
  else if (failure instanceof ModelFailedError) printRequestFailure(failure, secretValues);
  else if (isSaidInItsMessage(failure)) console.error(failure.message);
  else throw failure;
  console.error(`To resume it: npm run cli -- resume ${runKey}`);
}

function showHelperUnavailable(
  failure: HelperUnavailableError,
  secretValues: readonly string[],
): void {
  console.error(
    failure instanceof HelperAnswerUnreadableError
      ? "No email: the helper's answer could not be read, and no email is written without it."
      : "No email: the helper was unavailable, and no email is written without its answer.",
  );
  printRequestFailure(failure, secretValues);
}

/** A failure of the run, not of the program, whose message is all there is to tell the person. */
function isSaidInItsMessage(failure: unknown): failure is Error {
  return failure instanceof ConditionCouldNotRunError || failure instanceof ModelAnswerEmptyError;
}

// The last draft is shown so the person can see what was refused, and labelled so it is never
// taken for the email.
function showEveryDraftRejected(
  { lastDraft, draftCount }: EveryDraftRejectedError,
  secretValues: readonly string[],
): void {
  console.error(`No email: all ${draftCount} drafts were rejected.`);
  console.error("The last draft, rejected and not an email:");
  const draft = withSecretValuesRemoved(lastDraft.text.trim(), secretValues);
  for (const line of draft.split("\n")) console.error(`  | ${line}`);
  console.error("Its issues:");
  for (const issue of lastDraft.issues) {
    console.error(withSecretValuesRemoved(`  - ${issue.rule}: ${issue.location}`, secretValues));
  }
}
