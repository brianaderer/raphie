import type { Alert, AlertChannel } from "./alerter.ts";

/** Prints the alert on standard error, so it never mixes into output that is piped elsewhere. */
export class TerminalChannel implements AlertChannel {
  deliver(alert: Alert): void {
    const parts = [
      "ALERT",
      alert.source,
      alert.kind,
      alert.subject,
      `${alert.durationMs} ms`,
      alert.detail,
    ];
    console.error(parts.join("  "));
  }
}
