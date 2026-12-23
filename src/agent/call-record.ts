import type { RunRecorder } from "../database/recorder.ts";
import type { FinishedModelCall } from "../model/handler.ts";
import type { AttemptRecord } from "../requester/requester.ts";

/**
 * Stores every attempt of a finished call on an outside service under the run and the step that
 * made it: exactly what was sent, the whole response, and when each attempt was sent and
 * answered (plans/09-database.md, plans/11-checkpointer.md).
 */

export interface FinishedServiceCall {
  /** The helper, or the provider and model. */
  service: string;
  sent: Record<string, unknown>;
  attempts: AttemptRecord[];
}

export interface WhereACallWasMade {
  runKey: string;
  step: string;
}

export async function storeModelCall(
  recorder: RunRecorder,
  where: WhereACallWasMade,
  call: FinishedModelCall,
): Promise<void> {
  const { provider, model, sent, attempts } = call;
  await storeServiceCall(recorder, where, { service: `${provider} ${model}`, sent, attempts });
}

export async function storeServiceCall(
  recorder: RunRecorder,
  where: WhereACallWasMade,
  call: FinishedServiceCall,
): Promise<void> {
  for (const attempt of call.attempts) {
    await recorder.storeResponse({
      ...where,
      service: call.service,
      requestKey: attempt.idempotencyKey,
      attempt: attempt.attempt,
      request: call.sent,
      status: attempt.status,
      response: attempt.body ?? attempt.error,
      outcome: attempt.kind,
      durationMs: attempt.durationMs,
      sentAt: attempt.sentAt,
      answeredAt: attempt.answeredAt,
    });
  }
}
