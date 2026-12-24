# Helper mock

[← Architecture index](README.md) · Plan: [plans/14-helper-mock.md](../../plans/14-helper-mock.md)

## Purpose

`src/helper-mock/helper-mock.ts` answers in place of the go-to-market helper endpoint by asking a
real model about the company. The helper stub
([helper-stub.md](helper-stub.md)) has no model, so the mock is what gives any company a person
types hints of its own. It exists only to test the tool against: the model makes up a plausible
answer for six of the hints whether or not it knows the company, and the mock draws the seventh,
the confidence, at random, so either side of the confidence line can be reached with any name. The
stub stays, and the tests use the stub.

It is the scenario `modelled` of the stand-in helper, which `write-email`, `test-endpoint`
and `resume` ask when neither the flag nor `HELPER_STUB` names another ([cli.md](cli.md)); a smoke case may
name it too ([evals.md](evals.md)). It makes one real model call
for each helper request it works on, and needs `OPENAI_API_KEY`.

## Public interface

| Name | What it is |
|---|---|
| `createHelperMock(parts)` | The mock, as a `HelperResponder` that the helper's server (`startHelperServer`, [helper-stub.md](helper-stub.md)) answers valid requests with. It accepts a body with a `name`, a `description`, or both. |
| `HelperMockParts` | `analyse`, the company analysis to ask; `random`, a source of numbers from 0 up to 1 (`Math.random` unless given); `holdRange`, the shortest and longest hold (`HOLD_RANGE` unless given); `secretsToHide`, values that must never reach an answer's body, such as the key. |
| `CompanyAnalysis` | `(company) => Promise<object>`: what the mock asks, answering with the six facts. The program gives it `analyseCompany` from the agent package ([agent.md](agent.md)). |
| `CompanyAnswerMisfitError` | In `src/helper-mock/company-answer-misfit.ts`: the analysis answered, and its answer was not the six facts. The message says what did not fit. |
| `REFUSAL_SHARE`, `HOLD_SHARE`, `HOLD_RANGE` | 0.06, 0.24, and 5,700 to 14,900 ms: the shares of requests refused and of answers held, and the range of a hold (measured; `plans/14-helper-mock.md`, Chance). |
| `CONFIDENCE_DECIMAL_PLACES` | 2: the drawn confidence is rounded to this many places. |

## How it works

For each valid request it draws from `random`, in this order:

1. Whether to refuse at once (below `REFUSAL_SHARE`): a 503 with `error` "Failed to analyze company
   go-to-market hints" and `message` "API service temporarily unavailable". The model is not asked.
2. Whether to hold the answer (below `HOLD_SHARE`), and if so for how long, evenly within the hold
   range.
3. Then it runs the analysis, and, when the analysis answers, draws the confidence evenly between 0
   and 1, rounded to `CONFIDENCE_DECIMAL_PLACES`, and adds it to the six facts to make the seven
   fields of the brief's shape, answered 200. A refused request or a failed analysis draws no
   confidence.

The hold is a floor measured from the request's arrival, not a wait added to the model's time: the
answer is given to the server with a delay of whatever is left of the hold once the analysis has
ended, and none when the model took longer. Adding it on top would push answers past the
requester's limit of 20 seconds an attempt.

A failed analysis becomes a 503 with the same `error`:

- the model's answer was not the six facts (`CompanyAnswerMisfitError`): `message` is that
  error's own, "The model's answer was not valid hints:" and what did not fit;
- any other failure, such as the requester giving up: `message` is "LLM API request failed: "
  followed by the failure's text and, when there is one, the provider's last answer, with the
  secret fields hidden as the request log hides them.

Every message has each of `secretsToHide` replaced by its length, so the key's value is never in a
response body even when the provider's own error names it.

The server, not the mock, sends the answer and waits out the hold; a wait ends when the asker goes
or the server closes ([helper-stub.md](helper-stub.md)). The mock keeps nothing between requests:
two requests for the same company are two model calls.

The mock imports nothing from LangChain, no provider and nothing from the agent package. The
failure it tells apart, `CompanyAnswerMisfitError`, is its own, in
`src/helper-mock/company-answer-misfit.ts`, which imports nothing; the analysis raises it.

## Uses

- [The helper stub](helper-stub.md): the `HelperResponder` and `CompanyInRequest` types, the
  503 body and its `error` text.
- [The request log](logger.md): `withSecretsHidden` and `withSecretValuesRemoved` from
  `src/logger/secrets.ts`.
- [Configuration](config.md): the `HoldRange` type and `checkedHoldRange`.

## Used by

- `src/helper-stand-in/helper-stand-in.ts` ([helper-stand-in.md](helper-stand-in.md)), which puts
  it together for the scenario `modelled`, for a command and for a pass of the smoke suite.
- [The agent](agent.md): `src/agent/company-hints.ts` raises `CompanyAnswerMisfitError`.
- `tests/helper-mock/helper-mock.test.ts`, `tests/helper-stub/helper-stub.test.ts` and
  `tests/support/held-answer-abandoned.ts`.

## Configuration and data

It reads no settings itself. The program sets the hold range from `HELPER_MOCK_SHORTEST_HOLD_MS`
and `HELPER_MOCK_LONGEST_HOLD_MS` when they are set, and the secret to hide from `OPENAI_API_KEY`.
`createHelperMock` refuses a hold range whose shortest is above its longest with an
`InvalidSettingError` that names both settings, which ends the program with exit code 2.
It stores nothing: the model calls it causes are in the request log, whole, as every model call
is; they are not recorded in the database (OPEN-43 in `plans/90-open-questions.md`).

The tests are in `tests/helper-mock/helper-mock.test.ts`. They ask a local server that speaks
OpenAI's wire format, never a live model, and supply their own random numbers and holds of a
fraction of a second.
