import type { AttemptRecord } from "../requester/requester.ts";

/** Prints why a request failed and what became of each attempt, on standard error. */
export function printRequestFailure(failure: Error & { attempts?: unknown }): void {
  console.error(failure.message);
  const attempts: AttemptRecord[] = Array.isArray(failure.attempts) ? failure.attempts : [];
  for (const attempt of attempts) console.error(describeAttempt(attempt));
}

function describeAttempt(attempt: AttemptRecord): string {
  const status = attempt.status === undefined ? "" : ` (${attempt.status})`;
  const detail = attempt.body === undefined ? (attempt.error ?? "") : JSON.stringify(attempt.body);
  return `  attempt ${attempt.attempt}: ${attempt.kind}${status}, ${attempt.durationMs} ms  ${detail}`;
}
