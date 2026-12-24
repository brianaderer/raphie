# Helper stub

[← Architecture index](README.md)

## Purpose

`src/helper-stub/helper-stub.ts` answers in place of the go-to-market helper endpoint, on this
machine. It is the helper the tool asks by default; the outside endpoint was answering only errors
when this was built (`docs/helper-endpoint-outage.md`). It is
a real HTTP server, so the requester, its limits, its retries and the log all work as they do
against the real endpoint.

## Public interface

`startHelperStub(scenario, options?)` starts the server on a free port of `127.0.0.1` and answers
with its `url` and a `close` function. `options` lets a test supply the random numbers and the
length of a slow answer.

`startHelperServer(responder)` starts the same server with any `HelperResponder` answering valid
requests. A responder says whether a request names the company well enough
(`canAnswer(company)`) and gives the answer (`answer(company)`), at once or as a promise. The stub's
scenarios are one responder; [the helper mock](helper-mock.md) is another. `CompanyInRequest` is
the request's `name` and `description`, trimmed, each empty when absent. `HelperAnswer` is a
status, a body and how long to hold it. `UNAVAILABLE_BODY` and `HELPER_FAILURE_ERROR` are the real
endpoint's 503 body and its `error` text, shared with the mock.

`StubScenario` names what it can play:

| Scenario | What it does |
|---|---|
| `as-specified` | What the brief describes. One valid request in ten gets a 503. One in ten of the rest is answered after 3 to 8 seconds. The others are answered at once. |
| `always-unavailable` | A 503 to every valid request. |
| `high-confidence` | A 200 at once, with `confidence` 0.85. |
| `low-confidence` | A 200 at once, with `confidence` 0.15. |

The flag's fifth scenario, `modelled`, is not the stub's: it is [the helper mock](helper-mock.md),
served by this module's server, whose hints are made up by a model and whose confidence is drawn
at random.

The program starts it for every command that asks the helper: on the scenario the
`--helper-stub` flag names, else the one `HELPER_STUB` names, else `modelled`
([cli.md](cli.md)). The smoke suite starts it for each pass, on the scenario the case names
([evals.md](evals.md)).

## How it works

It makes the checks of the helper's contract: 404 for anything but
`POST /company-analysis`, 400 for a body that is not JSON, and 400 for a body the responder cannot
answer: for the stub's scenarios one with no usable `name`, for the mock one with neither a `name`
nor a `description`. It sends back the request's `X-Request-Id`.

The answer may be worked out over time. It is sent once worked out and its `delayMs` has passed.
The wait ends without sending when the asker goes or the server closes, and is not started at all
when the asker went while the answer was being worked out, so nothing is left to keep the program
running. A responder that fails gets a 500 with the error's text.

It has no model. It knows the three companies the brief names (Big Bet Sports, Riverline
Sportsbook, ApexPay Gaming) and answers with high confidence for those. For any other name every
hint is `unknown` or empty, and the confidence is low. The two confidence scenarios keep the
company's hints and replace only the confidence.

A slow answer waits on a timer. The timer is cancelled when the asker goes or the stand-in is closed, so
it never keeps the program running after its work is done.

`as-specified` uses real chance when a person runs it. No test does: the tests of that scenario
supply their own random numbers, and that it is the default is tested on the function that reads the
flag, without starting the stand-in.

## Uses

Node's `http` only.

## Used by

- [The helper stand-in](helper-stand-in.md): `src/helper-stand-in/helper-stand-in.ts`, which
  `src/cli.ts` calls to start it for one run, and closes it at the end, and
  `src/helper-stand-in/scenarios.ts`, which takes the stub's scenario names from `StubScenario`.
- `src/cli/stub-flag.ts`, for which a bare flag means `StubScenario.AsSpecified`.
- [The smoke suite](evals.md), which starts it for each pass through `startHelperStandIn`.
- [The helper mock](helper-mock.md), which is a `HelperResponder` and uses its 503 body.

## Configuration and data

None. It keeps nothing between runs.

The tests are in `tests/helper-stub/helper-stub.test.ts`, `tests/helper-mock/helper-mock.test.ts`,
and those of the flag in `tests/cli/helper-stub-flag.test.ts` and `tests/cli/stub-flag.test.ts`.
