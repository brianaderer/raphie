import { DelegateBackoff, handleWhen, retry, TimeoutStrategy, timeout, wrap } from "cockatiel";
import type { RequestPolicy } from "../config/config.ts";

/**
 * The time limits and retries one request runs under. The only place `cockatiel` is used, so the
 * package can be replaced without the requester changing (plans/01-requester.md).
 */

/** What the limits ask of the request they hold: what to retry, how long to wait, whom to tell. */
export interface RetryRules {
  isWorthRetrying(failure: unknown): boolean;
  waitBeforeRetryingMs(failure: unknown): number;
  onRetryScheduled(waitMs: number): void;
}

/** Work run under the limits. Each attempt is given a signal aborted when a time limit runs out. */
export interface Limits {
  execute<Answer>(attempt: (signal: AbortSignal) => Promise<Answer>): Promise<Answer>;
}

/** Three layers: the total time limit, the retries inside it, the limit on each attempt. */
export function limitsOf(policy: RequestPolicy, rules: RetryRules): Limits {
  const retries = retry(
    handleWhen((failure) => rules.isWorthRetrying(failure)),
    {
      // cockatiel counts retries, not attempts.
      maxAttempts: policy.maxAttempts - 1,
      backoff: new DelegateBackoff(({ result }) => rules.waitBeforeRetryingMs(failureIn(result))),
    },
  );
  retries.onRetry(({ delay }) => rules.onRetryScheduled(delay));
  // Cooperative: the limit cancels the attempt, and the attempt itself reports what happened.
  const totalLimit = timeout(policy.totalBudgetMs, TimeoutStrategy.Cooperative);
  const attemptLimit = timeout(policy.attemptTimeoutMs, TimeoutStrategy.Cooperative);
  const layers = wrap(totalLimit, retries, attemptLimit);
  return { execute: (attempt) => layers.execute(({ signal }) => attempt(signal)) };
}

function failureIn(result: unknown): unknown {
  return (result as { error?: unknown }).error;
}
