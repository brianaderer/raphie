import type { RunRecorder } from "../database/recorder.ts";
import type { FinishedModelCall } from "../model/handler.ts";

/**
 * Stores every attempt of a finished model call under the run and the step that made it: exactly
 * what was sent, the whole response, and when each attempt was sent and answered
 * (plans/09-database.md, plans/11-checkpointer.md).
 */
export async function storeModelCall(
  recorder: RunRecorder,
  where: { runKey: string; step: string },
  call: FinishedModelCall,
): Promise<void> {
  const { provider, model, sent } = call;
  for (const attempt of call.attempts) {
    await recorder.storeResponse({
      ...where,
      service: `${provider} ${model}`,
      requestKey: attempt.idempotencyKey,
      attempt: attempt.attempt,
      request: sent,
      status: attempt.status,
      response: attempt.body ?? attempt.error,
      outcome: attempt.kind,
      durationMs: attempt.durationMs,
      sentAt: attempt.sentAt,
      answeredAt: attempt.answeredAt,
    });
  }
}
