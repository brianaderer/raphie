# Requester

[← Architecture index](README.md)

## Purpose

`src/requester/` carries out one request to a service that can be slow or fail. It limits each
attempt, retries when a retry could help, stops when its attempts or its total time are used up,
and records everything. The caller gets a usable answer or a named failure.

## Public interface

`createRequester({ logger, policy })`, in `src/requester/requester.ts`, answers with a `Requester`:

| Function | What it does |
|---|---|
| `send(request, options?)` | Sends an HTTP request (`method`, `url`, `headers`, `body` as JSON). Answers with the status, headers, parsed body and the attempts it took. |
| `run(operation, options?)` | Runs any `Operation` in the same way. Answers with the request's id, the successful attempt's outcome and the attempts. |

`options.limits` replaces any of the four limits for that request only; each one left out is the
requester's own. `options.onEvent` is told of each event as it happens ([events.md](events.md)).

An **`Operation`** is something that can be attempted: `describe` says what is being sent, for the
log, and `attempt` makes one attempt and answers with its outcome. An attempt must not throw. It
is given a signal that is aborted when time runs out, the request's id and idempotency key, and
`handOnToken`, for text that arrives before the answer is complete.

Each attempt is kept as an `AttemptRecord`: its outcome, its number, the request's id and
idempotency key it went out with, `sentAt` and `answeredAt` (when it began and when it was
answered or given up on, to the millisecond) and `durationMs`, the difference of the two.

A failure is one of three errors, each a `RequestFailure`. Each carries every attempt, in
`attempts`:

| Error | Meaning |
|---|---|
| `RequestRejectedError` | The service said the request itself is wrong, or ended a model's answer incomplete. It was not repeated. The message gives the status or, when there was none, the service's reason. |
| `RequestBudgetSpentError` | The attempts or the total time were used up. |
| `RequestStreamBrokenError` | The answer stopped after part of it had been handed on. It was not repeated. |

`attemptsCarriedBy(failure)` answers with the attempts any error carries, a `RequestFailure` or
another error that kept them, and with none for an error that came before the first attempt. The
model handler, the helper's client and the command line's printing of a failure all read them
through it.

`src/requester/attempt.ts` holds the HTTP exchange (`httpExchange`), the `AttemptRecord` type, and
three helpers for other operations: `kindOfFailedStatus`, `describeError` and `markHeadersOf`.

The module has four files, each with one reason to change:

| File | What it holds |
|---|---|
| `src/requester/requester.ts` | `createRequester`, the failures, and the course of one request: its attempts, what ended each, whether to retry and how long to wait. |
| `src/requester/attempt.ts` | The HTTP exchange and what an attempt is. |
| `src/requester/limits.ts` | `limitsOf(policy, rules)`: the time limits and retries, the only use of `cockatiel`. |
| `src/requester/request-record.ts` | `RequestRecord`: what is written to the log and told to the listener about one request, one method per event. |

## How it works

**Three layers**, from `cockatiel` and kept behind `limitsOf` in `src/requester/limits.ts`: the
total time limit, the retries inside it, and the time limit on each attempt. The request hands the
limits its own rules: which failures are worth a retry, the wait each one carries, and whom to tell
that a retry is scheduled. Both time limits work by aborting the signal; the attempt then reports how it
ended.

**What is retried.** No answer in time, a failed connection, 408, 429, any 5xx, and a 2xx whose
body is not JSON. Any other status fails at once. An operation other than an HTTP exchange decides
for itself which outcome its answer has; the OpenAI provider's choices are in [model.md](model.md).

**The wait.** `firstBackoffMs`, doubled after each attempt, spread a quarter either side so that
two clients do not retry in step and the second wait is still always longer than the first. A
`Retry-After` header given in whole seconds replaces the wait; one given as a date is ignored. A
wait that would not end before the total limit is not started: the request fails then.

**Text handed on.** Once any text of an attempt has been handed on, a failure of that attempt is
not retried, because the caller may already have shown the text.

**One limit covers a whole streamed attempt.** The attempt's limit runs from its start to its last
piece of text. A model still writing when it runs out is cut off, and the request fails without a
retry (OPEN-12 in `plans/90-open-questions.md`).

**Marks.** Each request gets a random `X-Request-Id` and `Idempotency-Key`, the same on every
attempt. `markHeadersOf(marks)`, in `src/requester/attempt.ts`, is the one place the two headers
are named: the HTTP exchange sends them, and so does the OpenAI provider.

**The record.** `RequestRecord` writes every event to the log; an attempt's line also holds the whole answer, its
marks and its two times, and the
first line holds what was sent and the limits in force. Successes are `info` or `debug`, a failed
attempt is `warn`, a failed request is `error`. Each piece of text is logged at `trace`, which the
default level leaves out, by its length only: the listener is handed the text, the log is not. A
completed answer's text is in its attempt's line. When a streamed answer breaks off, the text that
had arrived is put on the broken attempt's line as `textHandedOn`, so the log holds it whole and
searches it whole for secrets.

**A listener that throws** does not fail the request; the error is logged.

## Uses

- `cockatiel`, for the limits and retries (only in `src/requester/limits.ts`), and Node's `fetch`,
  for the exchange.
- [Events](events.md), [the request log](logger.md), and the `RequestPolicy` type of
  [configuration](config.md).

## Used by

- [The command line](cli.md): `test-endpoint` calls `send`; `src/cli/model-handler.ts` creates the
  requester for the model request handler, for `test-model`, `write-email`, `resume` and the helper
  mock; `src/cli/email-run.ts` creates the one the helper's client uses; `src/cli/attempts.ts`
  prints the attempts of a failure, read with `attemptsCarriedBy`; `test-endpoint` recognises a
  failure as a `RequestFailure`.
- [Model requests](model.md): the handler calls `run`, and the OpenAI provider supplies the
  operation.
- [The helper client](helper.md): runs `httpExchange` with `run`.
- [The agent](agent.md): `src/agent/email-errors.ts` recognises the three failures.
- [The smoke suite](evals.md) creates one for its passes.

## Configuration and data

The four limits are handed in as `policy`; the defaults and variables are in
[config.md](config.md). It stores nothing itself.

The tests are in `tests/requester/requester.test.ts`, against a real HTTP server on a local port.
