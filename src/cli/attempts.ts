import { withSecretValuesRemoved } from "../logger/secrets.ts";
import type { AttemptRecord } from "../requester/requester.ts";

/**
 * Prints why a request failed and what became of each attempt, on standard error, with the
 * program's secret values removed: a service may repeat a key back in the body of its error.
 */
export function printRequestFailure(
  failure: Error & { attempts?: unknown },
  secretValues: readonly string[],
): void {
  const shown = (line: string) => console.error(withSecretValuesRemoved(line, secretValues));
  shown(failure.message);
  const attempts: AttemptRecord[] = Array.isArray(failure.attempts) ? failure.attempts : [];
  for (const attempt of attempts) shown(describeAttempt(attempt));
}

function describeAttempt(attempt: AttemptRecord): string {
  const status = attempt.status === undefined ? "" : ` (${attempt.status})`;
  const detail = attempt.body === undefined ? (attempt.error ?? "") : JSON.stringify(attempt.body);
  return `  attempt ${attempt.attempt}: ${attempt.kind}${status}, ${attempt.durationMs} ms  ${detail}`;
}
