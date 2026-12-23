import type { Alert, AlertChannel } from "../../src/alerts/alerter.ts";

/** An alert channel that keeps every alert delivered to it, for a test to inspect. */
export class RememberingChannel implements AlertChannel {
  readonly delivered: Alert[] = [];

  deliver(alert: Alert): void {
    this.delivered.push(alert);
  }
}
