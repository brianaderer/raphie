# 01 — Requester

[← Index](00-index.md) · [02 Command line](02-command-line.md) · [03 Request log](03-request-log.md) · [04 Groundwork](04-groundwork.md) · [Open questions](90-open-questions.md)

## Goal

One module through which the tool makes an HTTP request to a service that can be slow or fail,
and gets back either a response or a clear failure, within a bounded time.

It retries asynchronously with backoff, stops at a failure budget, and abandons any attempt that
has had no answer in 20 seconds.

Its first caller is the go-to-market helper described in `README.md`, which the brief says "can
occasionally take several seconds" and "may return 503". The caller must always get an answer it
can act on: the helper's response, or, once the retries are spent, a failure that says why and
carries every attempt. On that failure no email is written, and the command reports it and
exits non-zero (decided 2026-12-23, below). *(Superseded: the email is still written when the
helper fails.)*

The call to OpenAI is made by the `openai` package, as the brief requires, and this module runs that
call under the same limits, retries and record (`plans/07-agentic-request-handler.md`).

**Terms used here.** A *request* is one thing a caller asks for. An *attempt* is one HTTP
exchange made for it; a request has one or more attempts. The *failure budget* is the limit on
how much failure one request may absorb before the requester gives up: at most 3
attempts and at most 60 seconds in all (decided).

## Flow

```mermaid
flowchart TD
  A[caller asks for a request] --> B[give the request an id and a fixed idempotency key]
  B --> C[attempt: send, with a 20 second limit]
  C --> D{what came back}
  D -- "2xx" --> OK[return the response]
  D -- "4xx other than 408 and 429" --> F[fail: the request itself is wrong, a repeat cannot help]
  D -- "503, other 5xx, 408, 429" --> R{budget left?}
  D -- "no answer in 20 seconds" --> R
  D -- "connection failed" --> R
  R -- "yes: fewer than 3 attempts made, and the wait fits in the 60 seconds" --> W[wait about 0.5 s, then 1 s, or as long as Retry-After asks] --> C
  R -- "no: 3 attempts made, or the wait would pass 60 seconds" --> F2[fail: budget spent, carrying every attempt's outcome]
  C -. "each attempt, each outcome" .-> L[(request log, plate 03)]
  OK -. "final result" .-> L
  F -. "final result" .-> L
  F2 -. "final result" .-> L
```

A failure is raised as an error that says which kind it is (rejected, or budget spent) and
carries the outcome of each attempt. The requester never returns an empty value to mean failure
(`AGENTS.md`, rule 11). The caller decides what a failure means for it.

## Data model

Nothing is stored by this module. In memory, for the life of one request:

| Thing | Holds |
|---|---|
| Request | its id (a UUID), its idempotency key (a UUID, the same for every attempt), method, URL, headers, body, and the policy it runs under |
| Policy | the per-attempt time limit (20000 ms), and the failure budget: 3 attempts, 60000 ms in all, a first wait of about 500 ms that doubles (all decided) |
| Attempt | its number, when it started, how long it took, and its outcome: a status with headers and body, a timeout, or a connection error |

The defaults sit at the top of `src/config/`, the one place settings are read (plate 04). The
requester receives its policy as an argument and reads no settings itself.

**The limits are settings, not constants** (decided). Each has a default and can be changed for
one run or for a machine by an environment variable, in `.env` or on the command line, without
touching code *(names proposed)*:

| Variable | Default | What it limits |
|---|---|---|
| `HELPER_ATTEMPT_TIMEOUT_MS` | `20000` | how long one attempt may wait for an answer |
| `HELPER_MAX_ATTEMPTS` | `3` | how many attempts one request may make |
| `HELPER_TOTAL_BUDGET_MS` | `60000` | how long one request may take in all |
| `HELPER_FIRST_BACKOFF_MS` | `500` | the first wait between attempts, which then doubles |

They are read once, by the configuration module of plate 04, which refuses a value that is not a
whole number above zero and names the variable. The policy in force is written to the log with
every request (plate 03), so a record always shows which limits produced it.

**What was measured, and why the defaults are what they are.** On 2026-12-23, 6 of 20 valid
requests to the helper took between 5 and 15 seconds to answer, the slowest 14.8 seconds; the
other 14 answered in under half a second. Every one was a 503, so nothing is known yet about how
long a successful answer takes. A limit of 7 seconds per attempt, the first value chosen, would
have abandoned 5 of those 6 slow answers before they arrived. At 20 seconds every answer seen so
far arrives, with room to spare, and the total of 60 seconds leaves room for three such attempts.

**How the two limits meet.** Three attempts at 20 seconds each, with waits of about 0.5 and 1
second between them, would take 61.5 seconds, just over the 60 allowed. So the total-time limit
is the one that ends the worst case: an attempt never runs past the 60 second mark, which leaves
a third attempt about 18.5 seconds when the first two both ran to their full 20. A wait that
would itself pass the mark is not started; the request fails then. Whichever limit is reached
first ends the request. The log says which limit ended an attempt: its own, or the total.

## Edge contracts

**Callers to the requester** *(proposed)*. `createRequester({ logger, policy })` in
`src/requester/` returns one function, `sendRequest(request)`, so the logger and the limits are
handed in and the requester builds neither. It returns the response (status, headers, parsed body) or raises. The HTTP
library is wrapped behind this interface, so no other module imports it.

**The requester to the remote service.** HTTPS, JSON body, `Content-Type: application/json`. No
authentication for the helper. Every attempt carries two extra headers:

- `Idempotency-Key`: the request's key, identical on every attempt of that request.
- `X-Request-Id`: the request's id, so the service's records and ours can be matched.

**What makes a repeat safe.** Measured 2026-12-23 against the helper:

- VERIFIED: the helper returns our `X-Request-Id` value in its response headers, so it reads the
  header and attempts can be matched to its side.
- VERIFIED: it accepts a request carrying `Idempotency-Key` without complaint, and returns
  nothing that acknowledges the key.
- INFERRED: it does not act on the key. A client cannot make a server idempotent; only the
  server can remember a key and replay its first answer. Whether it does could only be shown by
  two successful answers to one key, and the helper has not answered successfully today
  (`docs/helper-endpoint-outage.md`).
- INFERRED from the brief: the call looks up hints and changes nothing, so repeating it is safe
  in any case. The cost of a repeat is time, and possibly a different answer for the same name.

So the key is sent because it costs nothing and is the standard way to mark attempts as one
request; safety of a repeat rests on the call being a read. A method that changes something on
the far side would need the service to honour the key before this module retried it.

**Errors.** Retried: no answer within the limit, a failed connection, 408, 429, and any 5xx.
Not retried: any other 4xx. When a 429 or 503 carries `Retry-After`, the wait is that long if it
fits in the remaining budget, and the request fails at once if it does not *(proposed)*.

**Packages** *(proposed)*. `cockatiel` (4.0.0) for the failure handling, round Node's `fetch` for
the exchange. `cockatiel` supplies three layers: an outer time limit (the budget), a retry, and a
time limit on each attempt, and it raises an event on each retry. What it does not do, checked by
running it, is ours to write and test:

- Its `maxAttempts` counts retries, not attempts, so it is set to `HELPER_MAX_ATTEMPTS` minus 1.
- It starts a wait even when the wait would pass the total, so our code checks the time left
  before each wait and fails at once when the wait does not fit.
- Its default random spread is wide enough that a second wait can be shorter than the first.
  The spread is set to 25% either side of 0.5 s and of 1 s, so the two never overlap.
- It has no event for an attempt starting, and reports success separately. The function that
  performs one attempt logs its own start and its own outcome; the retry event logs the wait.

**A 2xx whose body is not JSON** is a failed attempt and is retried, like a 5xx *(proposed)*:
the service answered, but not with something the caller can use.

## Streaming

*(The details are proposed. What is built, and where it departs, is in the change log.)* An HTTP
exchange waits for the whole body and parses it as JSON (`src/requester/attempt.ts`). A streamed
response changes these things:

- **What is returned**: the caller gets a stream of typed events as they happen. First the
  request's status: request started, attempt started, attempt failed, retry scheduled. Then,
  once a model replies, its text as token events. Last, request succeeded or request failed,
  carrying the attempts. A caller that wants only the result can still await it.
- **The event types** live in one shared module *(location proposed: `src/events/`)*, imported
  by the requester that emits them, the handler that passes them on, the command line that
  shows them and the logger that records them. Each event is one member of a discriminated
  union, so a reader that forgets a kind does not compile. The log's event names
  (`src/logger/logger.ts`) come from the same module *(proposed)*, so one event has one name
  everywhere.
- **Any operation, not only an HTTP exchange**: the requester runs its limits and retries round
  an operation it is handed. The HTTP exchange it makes itself is one such operation; a
  provider's call through its package is another (`plans/07-agentic-request-handler.md`).
- **The time limits**: "no answer within the attempt's limit" splits into no first event
  within a limit, and too long a silence between events. The total limit still bounds all of it.
- **Retries**: a failure before the first event is retried as now. A stream that breaks after
  events have been handed on is not retried by the requester, because the caller may already
  have shown them; it ends with a failure that says how far it got.
- **The record**: the log holds every event of every attempt, whole (`AGENTS.md`, rule 9), and
  the assembled text.

## Tests

Written first, with `vitest` (decided, plate 04), against a real HTTP server started
by the test on a local port (`node:http`), so real sockets and real timeouts are exercised
(`AGENTS.md`, rule 3). File: `tests/requester/requester.test.ts`. Time limits are passed in as
policy, so the tests use milliseconds, not seconds.

- a 200 on the first attempt returns the response after exactly one attempt;
- a 503 followed by a 200 returns the response after two attempts;
- a server that answers later than the limit counts as a failed attempt and is retried;
- a 400 fails at once, after one attempt;
- 503 on every attempt fails when the attempts run out, and the error carries each outcome;
- a request fails when the total time runs out, even with attempts left;
- an attempt in progress when the total time runs out is cut short at that moment, not at its
  own limit;
- no fourth attempt is ever made;
- the policy handed in is the policy the request runs under (reading and refusing the
  environment variables is tested in `tests/config/config.test.ts`, plate 04);
- every attempt of one request carries the same `Idempotency-Key`, and two requests differ;
- the second wait is always longer than the first (the spreads cannot overlap);
- a wait that would pass the total is not started, and the request fails at that moment;
- a 2xx whose body is not JSON is retried;
- a refused connection is retried, then fails as budget spent;
- every attempt and the final result reach the log (with plate 03's logger writing to a
  temporary folder).

## Rollout

1. The module and its tests, against the local server only.
2. The `test-endpoint` command of plate 02 pointed at the helper. The check: the printed
   result and the log agree with what `curl` shows for the same request.

## Open in this plan

- OPEN-12 is resolved: see Decided.
- OPEN-13 is resolved: the text of an answer that breaks off part-way is on its attempt's line.

The helper fails on every request today (resolved as OPEN-1: the
build proceeds against the stand-in in `plans/06-helper-stub.md`), so the success path is
tested against a local server.

## Decided

- 2026-12-23: When the helper is unavailable after the requester's retries, no email is
  written; the command reports the failure and exits non-zero. This replaces the decision that
  the email is written without hints.
- 2026-12-23: OPEN-12: one time limit covers a whole attempt, a streamed answer included, and
  its default stays 20 seconds. No separate limits for the first text or for silence between
  pieces.
- 2026-12-23: The requester runs its limits and retries round an operation it is handed, so a
  provider's call through its own package is retried, recorded and limited like an HTTP
  exchange.
- 2026-12-23: The requester emits events for the request's status, and when a model replies the
  same stream carries its tokens. The event types are a shared, typed module.
- 2026-12-23: The requester is to handle a response that arrives as a stream of server-sent
  events, and hand the events on as they arrive, so the command line can show a model's text
  while it is being written. Not yet designed; what it changes is listed under Streaming.
- 2026-12-23: The requester takes limits with a request (time per attempt, attempts, total
  time, first wait). Each one given replaces the environment's value for that request only.
  Model requests use this (`plans/07-agentic-request-handler.md`).
- 2026-12-23: The default limit on one attempt is 20000 ms and the default total is 60000 ms. This
  replaces 7 seconds and 20 seconds: the helper was measured answering as late as 14.8 seconds,
  which the first limit would have cut off. The attempts stay at 3.
- 2026-12-23: The per-attempt limit, the number of attempts, the total time and the first wait are each an
  environment variable with a default.
- 2026-12-23: Packages are chosen on fit for the job, not on size (plate 04).
- 2026-12-23: *(superseded for the total, see above)* The failure budget is per request: at most 3
  attempts and at most 20 seconds in all, waiting about 0.5 s then 1 s, with random spread.
- 2026-12-23: Written in TypeScript (plate 04).
- 2026-12-23: *(superseded, see above)* An attempt with no answer in 7 seconds is abandoned and
  counted as failed.
- 2026-12-23: Retries are asynchronous, wait with backoff, and stop at a budget.
- 2026-12-23: The plate is settled before any code is written.

## Change log

- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/requester/` holds the time limit per attempt, the retries with backoff, the total budget and the idempotency key, and `tests/requester/` passes. OPEN-13, a gap in what is logged of an answer that breaks off, stays open. Items marked proposed in this plate were built as written and stand as built.
- 2026-12-24: Wording brought into line with the tool as built, in the commit that adds this entry, with no change in behaviour: the rollout's second step says the helper, not the real helper. The outside endpoint is described in `docs/helper-endpoint-outage.md`.
- 2026-12-23: The two entries below joined on one branch: the piece-by-length logging now lives in
  `src/requester/request-record.ts`, the module the clean-code fixes gave the log and the
  listener.
- 2026-12-23: In the commit that adds this entry: each piece of a streamed answer is logged by its
  length, not its text, and the text handed on before an answer broke off is kept on that
  attempt's line as `textHandedOn` (OPEN-13 resolved). Tests in `tests/requester/requester.test.ts`.
- 2026-12-23: Clean-code fixes, no change in behaviour. In `8703185` the run of one request was
  split: `src/requester/request-record.ts` writes the log and tells the listener, and
  `src/requester/limits.ts` is the only use of `cockatiel`. In `0eb6592` the two mark headers are
  named once, in `markHeadersOf`. In `a4f54b1` the failures' base class, `RequestFailure`, is
  exported, and `attemptsCarriedBy` is the one reader of the attempts a failure carries. The tests
  in `tests/requester/requester.test.ts` pass unchanged.
- 2026-12-23: The commits of the entries below that name only their own commit: the goal's
  wording on a helper that fails is `04c386e`.
- 2026-12-23: The goal no longer says the email is still written when the helper fails: the
  requester's failure, after its retries, now ends the run of the email (`plans/10-agent.md`),
  in the commit that adds this entry. Nothing in `src/requester/` changed: the budget, the
  retries and the failure it raises are as before.
- 2026-12-23: OPEN-12 resolved; the build already matches, so nothing changes in the code.
What changed in this plate or in the build of it, newest first.

- 2026-12-23: Built (`dbb4ed7`): each attempt's record carries the two marks it was sent with and the
  times it was sent and answered, to the millisecond, so the database can store them
  (`plans/09-database.md`). The test is in `tests/requester/requester.test.ts` and passes.
- 2026-12-23: Built (`e41042d`): a request rejected without an HTTP status, as when the service cuts a
  model's answer short, fails with the service's reason in its message (OPEN-20 resolved). The test is in
  `tests/model/handler.test.ts` and passes.
- 2026-12-23: Tests added to `tests/requester/requester.test.ts`: 408, 429, 500 and 502 are retried like
  a 503, and 400, 404 and 499 are not; a `Retry-After` written as a date is passed over for the usual
  wait; a listener that throws is in the log (`cdcd462`, `2535d9e`). They pass. A model's answer that
  the service cut short is now a rejected request, whose message does not fit it (OPEN-20).
- 2026-12-23: The goal and the Streaming section now say that model calls run through this module and
  that streaming is built. The departures in the entry for `20b7ca7` are logged as OPEN-12 and
  OPEN-13. All the tests this plate lists exist in `tests/requester/requester.test.ts` and pass. The
  built requester offers two functions, `send` for an HTTP request and `run` for any operation, where
  the proposed contract names one, `sendRequest`.
- 2026-12-23: Built (`f075c9e`): the HTTP exchange with a limit per attempt, retries with backoff, the
  total budget, the two marking headers and the record of every attempt.
- 2026-12-23: Built (`20b7ca7`): limits given with a request; running an operation handed in; typed events to a listener; tokens handed on; an answer that breaks off after tokens is not repeated. Departures from the proposed Streaming section: the attempt's time limit is not yet split into a first-event limit and a silence limit, one limit still bounds the whole attempt; and single tokens are logged at `trace`, below the default level, while the whole response is logged with the attempt.
- 2026-12-23: Events and handed-in operations recorded under Decided and in Streaming.
- 2026-12-23: Streaming recorded under Decided, with a proposed section on what it changes.
- 2026-12-23: Limits given with a request recorded under Decided; not built yet. The helper's
  outage is no longer an open question: the build proceeds against a stand-in
  (`plans/06-helper-stub.md`).
- 2026-12-23: Defaults raised to 20 seconds per attempt and 60 seconds in all, in the goal, flow, policy, settings table and the arithmetic. From a consistency review: the package paragraph corrected to what `cockatiel` really does (checked by running it) and what remains ours; the defaults given one home in `src/config/`; the requester now receives its logger and policy; a non-JSON 2xx and a wait that does not fit are stated and tested.
- 2026-12-23: The four limits made settable by environment variable, with defaults; added what was measured of the helper's slow answers and what it implies for the defaults.
- 2026-12-23: Package changed from `p-retry` to `cockatiel` chosen on merit: it models the per-attempt limit, the retries and the total budget as three layers. Tests are written with `vitest`.
- 2026-12-23: Language set to TypeScript; test files renamed to `.ts`.
- 2026-12-23: Failure budget set to the ruled numbers (3 attempts, 20 seconds) in the terms, the flow, the policy and the tests; added how the two limits meet, since three full attempts do not fit in 20 seconds.
- 2026-12-23: Plate written.
