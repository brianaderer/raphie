# Helper client

[← Architecture index](README.md) · Plan: [plans/10-agent.md](../../plans/10-agent.md) (the hints step)

## Purpose

`src/helper/helper-client.ts` asks the go-to-market helper (`docs/challenge-brief.md`, section 4)
for its hints about one company. It is the only code that calls the helper, and it calls it only
through the requester, so the helper's time limits, retries, total budget and request log apply.

## Public interface

| Name | What it does |
|---|---|
| `new GoToMarketHelper({ requester, alerter, url, slowAlertMs })` | The client, for the helper at `url`. |
| `hintsFor(companyName, listeners?)` | Sends one `POST` to the helper whose body is `{ "name": companyName }`, retried by the requester, and answers with the hints. `listeners.onEvent` is told every event of the request; `listeners.onCallFinished` is handed the finished call, answered or not, before the hints are answered or the failure raised, and a failure there fails the call. |
| `CompanyHints` | The brief's shape: `vertical`, `companyType`, `operatingRegions`, `supportMotion`, `isCryptoRelated`, `kycAmlIntensity`, `confidence`. A field the helper did not return, or returned in another type, is left out. |
| `FinishedHelperCall` | Exactly what was sent (the method, the address, the body and the request's marks) and every attempt whole. |
| `HelperUnavailableError` | Raised when the helper gave no usable answer: the requester gave up on it (refused, out of attempts or time, or broken off), or it answered with something that is not an object (`HelperAnswerUnreadableError`). It carries every attempt. Any other error passes through unchanged. |
| `HelperAnswerUnreadableError` | The kind of `HelperUnavailableError` raised when the helper answered with something that is not an object of hints, so the command line can say that instead. |
| `HELPER_SERVICE` | `"helper"`: how the alerter and the stored record name it. |

## How it works

The request is the requester's own HTTP exchange (`src/requester/attempt.ts`), run with
`requester.run`, so what was sent can be described with the marks of its first attempt, as the
model request handler does for a model call. Each attempt that is answered or fails is reported to
the alerter, after the caller's listener has been told: a failed attempt raises a failed alert, and
one longer than `slowAlertMs` a slow one. The detail line is `alertDetailOf`, shared with the model
request handler (`src/alerts/alerter.ts`).

## Uses

- [The requester](requester.md): `Requester`, `httpExchange`, the three request failures.
- [Alerts](alerts.md): `Alerter`, `alertDetailOf`.
- [Events](events.md): the listener's type and the event names.

## Used by

- [The agent](agent.md): the email graph's hints step, which lets `HelperUnavailableError` end
  the run.
- [The command line](cli.md): `src/cli/email-run.ts` makes the client, for `write-email` and an
  email run's `resume`, and `src/cli/email-outcome.ts` shows `HelperUnavailableError` as the
  run's failure, with a first line of its own for `HelperAnswerUnreadableError`.
- [The smoke suite](evals.md) makes one for each pass, pointed at the stand-in it starts.
- `tests/helper/helper-client.test.ts`, against the helper's stand-in and local servers.

## Configuration and data

It reads no settings itself. The caller gives it the address to ask (for a command, `helperUrlOf(context)` in
`src/cli/command.ts`: the stand-in's, or `HELPER_URL` when a person set one; for the smoke suite,
always the stand-in's) and
`HELPER_SLOW_ALERT_MS` (5000 by default), both read by `readSettings`; the requester's limits are
the `HELPER_` limits. It stores nothing; the caller stores the finished call.
