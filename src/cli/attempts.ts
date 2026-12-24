import { withSecretValuesRemoved } from "../logger/secrets.ts";
import { type AttemptRecord, attemptsCarriedBy } from "../requester/requester.ts";

/**
 * Prints why a request failed and what became of each attempt it carries, on standard error,
 * with the program's secret values removed: a service may repeat a key back in the body of its
 * error.
 */
export function printRequestFailure(failure: Error, secretValues: readonly string[]): void {
  const shown = (line: string) => console.error(withSecretValuesRemoved(line, secretValues));
  shown(failure.message);
  for (const attempt of attemptsCarriedBy(failure)) shown(describeAttempt(attempt));
}

function describeAttempt(attempt: AttemptRecord): string {
  const status = attempt.status === undefined ? "" : ` (${attempt.status})`;
  const detail = attempt.body === undefined ? (attempt.error ?? "") : JSON.stringify(attempt.body);
  return `  attempt ${attempt.attempt}: ${attempt.kind}${status}, ${attempt.durationMs} ms  ${detail}`;
}
