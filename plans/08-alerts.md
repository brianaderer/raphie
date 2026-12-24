# 08 — Alerts

[← Index](00-index.md) · [07 Agentic request handler](07-agentic-request-handler.md) · [03 Request log](03-request-log.md) · [Open questions](90-open-questions.md)

## Goal

One module that any part of the tool uses to tell a person, at once, that something needs
their attention. It is separate from the services that raise alerts, so they share it.

For now it does one thing: it prints the alert at the terminal. Its first user is the agentic
request handler, which reports a model request that took over 5 seconds or failed.

## Flow

```mermaid
flowchart TD
  S[a service finishes a call] --> R[reports it: who, what, how long, failed or not]
  R --> Q{failed?}
  Q -- yes --> A[alert: failed]
  Q -- no --> T{longer than that service's limit?}
  T -- yes --> B[alert: slow]
  T -- no --> N[nothing]
  A --> D[each channel delivers it]
  B --> D
  D --> P[terminal channel: one line on standard error]
  D -- a channel raises --> X[the error is logged; the other channels still deliver; the caller is not interrupted]
```

## Data model

**Alert**: which service raised it (`source`), its kind (an enum: `Slow`, `Failed`), what it
concerns (for a model call, the provider and model), how long the call took, a detail line (the
failure's text), and the time.

**Slow limit**: each service states its own when it is given the alerter. A model request's
is 5000 ms by default, set in its provider's module and replaceable by an environment variable
(`plans/07-agentic-request-handler.md`).

Alerts are not stored by this module. Each one is also written to the request log at `warn`
*(proposed)*, so there is a durable record of what was shown.

## Edge contracts

In `src/alerts/`:

- **`AlertChannel`**: `deliver(alert)`. The one channel now is the terminal channel, which
  prints `ALERT  <source>  <kind>  <subject>  <duration>  <detail>` to standard error, so it
  never mixes into output that is piped elsewhere.
- **`Alerter`**: made from a list of channels and a logger. `reportCall({ source, subject,
  durationMs, failed, detail }, slowLimitMs)` decides whether the call is worth an alert and
  delivers it. A service never decides how an alert is shown, and a channel never decides
  what is worth one.

A new way of alerting (a chat message, a pager) is a new channel in the list; no service
changes. A new service that wants alerts is handed the same alerter.

A channel that fails must not fail the work that raised the alert: the error is logged and
delivery goes on.

## Tests

Written first, in `tests/alerts/alerter.test.ts`:

- a call that failed raises a `Failed` alert, whatever its duration;
- a call longer than the limit raises `Slow`; one exactly at the limit, and one under it, raise
  nothing;
- two services with different limits are judged each by its own;
- every channel in the list receives the alert;
- a channel that throws does not stop the next channel, does not throw to the caller, and the
  error is in the log;
- the alert is in the log at `warn`.

In `tests/alerts/terminal-channel.test.ts`: the line goes to standard error, not standard
output, and names the source, the kind, the subject and the duration.

## Rollout

1. The module and its tests. Nothing uses it yet.
2. The agentic request handler is handed it (`plans/07-agentic-request-handler.md`).

The helper's client is handed it too (`src/helper/helper-client.ts`), and reports each attempt
on the helper as `helper`, judged slow past `HELPER_SLOW_ALERT_MS`. *(Superseded: "The helper's
requester is not connected to it yet (proposed: connect it when the helper is integrated).")*

## Open in this plan

Nothing logged. The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: The alerter is a module of its own, shared between services, not a part of the
  agentic request handler.
- 2026-12-23: For now an alert is printed at the command line, and is raised for a model
  request that takes over 5 seconds or fails.

## Change log

- 2026-12-24: The rollout's note that the helper is not connected is marked superseded: the helper's client has reported to the alerter since the email graph was built.
- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/alerts/` reports a failed or slow call at the terminal and in the log, the model request handler and the helper's client are both handed it, and `tests/alerts/` passes. Items marked proposed in this plate were built as written and stand as built.
- 2026-12-23: Built (`e41042d`): an alert for a model call gives the failure's text, such as the service's
  reason for ending an answer early (OPEN-20 resolved), and is raised even when the caller's listener
  throws. The tests for both are in `tests/model/handler.test.ts` and pass.
- 2026-12-23: Built (`2535d9e`): an alert's own time is in the log as an ISO time (OPEN-14 resolved), and
  an alert is delivered even when the tally of model calls cannot be written. Both are tested, and the
  tests pass.
- 2026-12-23: The listed tests exist in `tests/alerts/` and pass. An alert's time is written to the log
  as an empty object (OPEN-14); the line's own time is right.
- 2026-12-23: Built (`20b7ca7`) as planned; the agentic request handler is its first user (`99b197b`).
- 2026-12-23: Plate written.
