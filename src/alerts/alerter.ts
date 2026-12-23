import { type AttemptSummary, EventName } from "../events/events.ts";
import type { Logger } from "../logger/logger.ts";

/** Tells a person at once that a call needs their attention (plans/08-alerts.md). */

export enum AlertKind {
  Slow = "slow",
  Failed = "failed",
}

export interface Alert {
  /** The service that raised it. */
  source: string;
  kind: AlertKind;
  /** What it concerns: for a model request, the provider and the model. */
  subject: string;
  durationMs: number;
  detail: string;
  at: Date;
}

/** One way of reaching a person. A new way is a new channel; no service changes. */
export interface AlertChannel {
  deliver(alert: Alert): void;
}

export interface ReportedCall {
  source: string;
  subject: string;
  durationMs: number;
  failed: boolean;
  detail: string;
}

/**
 * Shared between services. A service reports its calls and never decides how an alert is shown;
 * a channel shows alerts and never decides what is worth one.
 */
export class Alerter {
  constructor(
    private readonly channels: readonly AlertChannel[],
    private readonly logger: Logger,
  ) {}

  /** Raises an alert when the call failed or took longer than the reporting service's limit. */
  reportCall(call: ReportedCall, slowLimitMs: number): void {
    const kind = kindWorthAnAlert(call, slowLimitMs);
    if (kind) this.raise({ ...withoutFailedFlag(call), kind, at: new Date() });
  }

  private raise(alert: Alert): void {
    this.logger.warn(EventName.AlertRaised, { ...alert });
    for (const channel of this.channels) this.deliverThrough(channel, alert);
  }

  // A channel that fails must not fail the work that raised the alert.
  private deliverThrough(channel: AlertChannel, alert: Alert): void {
    try {
      channel.deliver(alert);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      this.logger.error(EventName.AlertNotDelivered, {
        channel: channel.constructor.name,
        error: text,
      });
    }
  }
}

function kindWorthAnAlert(call: ReportedCall, slowLimitMs: number): AlertKind | undefined {
  if (call.failed) return AlertKind.Failed;
  if (call.durationMs > slowLimitMs) return AlertKind.Slow;
  return undefined;
}

function withoutFailedFlag(call: ReportedCall): Omit<ReportedCall, "failed"> {
  const { failed: _failed, ...rest } = call;
  return rest;
}

/** The detail line of an alert for one attempt: its number, its outcome, its status and why. */
export function alertDetailOf(attempt: AttemptSummary): string {
  const status = attempt.status === undefined ? "" : ` (${attempt.status})`;
  const reason = attempt.error === undefined ? "" : `: ${attempt.error}`;
  return `attempt ${attempt.attempt}: ${attempt.outcome}${status}${reason}`;
}
