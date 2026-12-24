# Alerts

[← Architecture index](README.md)

## Purpose

`src/alerts/` tells a person at once that a call failed or was slow. It is separate from the
services that make calls, so that they can share it.

## Public interface

| Name | File | What it does |
|---|---|---|
| `Alerter` | `src/alerts/alerter.ts` | Made from a list of channels and a logger. `reportCall(call, slowLimitMs)` raises an alert when the call failed or took longer than the limit. |
| `AlertChannel` | `src/alerts/alerter.ts` | One way of reaching a person: `deliver(alert)`. |
| `TerminalChannel` | `src/alerts/terminal-channel.ts` | The one channel there is. Prints the alert on standard error. |
| `Alert`, `AlertKind`, `ReportedCall` | `src/alerts/alerter.ts` | What is delivered, its kind (`slow` or `failed`), and what a service reports. |
| `alertDetailOf(attempt)` | `src/alerts/alerter.ts` | The detail line for one attempt: its number, its outcome, its status and the error's text. Shared by the services that report attempts. |

## How it works

A service reports every call, with its own idea of what is slow. The alerter decides whether the
call is worth an alert: a failed call is, however quick; otherwise one that took longer than the
limit is, and one exactly at the limit is not. The service never decides how an alert is shown,
and a channel never decides what is worth one.

An alert is written to the log at `warn`, with the time it was raised in `at`, then given to each channel. A channel that throws does
not stop the others or the caller; its error is logged.

The terminal's line looks like this:

```
ALERT  model  failed  openai gpt-5.5  67 ms  attempt 1: answered, unavailable (503)
```

The last part is the detail the service reported. For a call to the model it ends with the error's text
when there is one, such as the reason OpenAI gave for ending an answer early.

## Uses

- [The request log](logger.md), and the event names and the attempt summary in [events.md](events.md).

## Used by

- [Model requests](model.md): the handler reports each attempt.
- [The helper client](helper.md): reports each attempt on the helper, as `helper`, against `HELPER_SLOW_ALERT_MS`.
- [Model requests](model.md): `src/model/handler-from-settings.ts` is handed the alerter.
- [The command line](cli.md): `test-model` and `resume` (through `src/cli/run-output.ts`),
  `write-email` and an email run's resume (through `src/cli/email-run.ts`) create it with the
  terminal channel.
- [The helper stand-in](helper-stand-in.md) creates one with the terminal channel, for the
  helper mock's model calls.
- [The smoke suite](evals.md) creates one with the terminal channel.

`test-endpoint` does not report its requests to it.

## Configuration and data

None of its own. For OpenAI the slow limit is `OPENAI_SLOW_ALERT_MS`, 5000 by default.

The tests are in `tests/alerts/`.
