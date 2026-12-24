# Helper stand-in

[← Architecture index](README.md) · Plans: [plans/06-helper-stub.md](../../plans/06-helper-stub.md), [plans/14-helper-mock.md](../../plans/14-helper-mock.md)

## Purpose

`src/helper-stand-in/` starts what answers for the go-to-market helper on this machine: the
helper stub ([helper-stub.md](helper-stub.md)) in one of its scenarios, or the helper mock
([helper-mock.md](helper-mock.md)) in the scenario `modelled`. The command line and the smoke
suite both start it, so it sits in a module of its own that either may import and that imports
neither.

## Public interface

| Name | File | What it does |
|---|---|---|
| `startHelperStandIn(scenario, settings)` | `src/helper-stand-in/helper-stand-in.ts` | Starts the stand-in in the scenario and answers with its `url` and a `close` function. `settings` is the program's settings and the environment that holds the model's key. |
| `StandInScenario` | `src/helper-stand-in/scenarios.ts` | Every scenario the stand-in can play: the stub's own (`StubScenario`), and `modelled`. |
| `SCENARIOS` | `src/helper-stand-in/scenarios.ts` | Their names, as a list. |
| `MODELLED_SCENARIO` | `src/helper-stand-in/scenarios.ts` | `modelled`, the scenario in which the helper mock answers. |

## How it works

For one of the stub's scenarios it starts the stub. For `modelled` it puts the mock together, in
this order: a logger and a terminal alerter of its own, the model handler
(`modelHandlerFor`, [model.md](model.md)), the company analysis on the handler
([agent.md](agent.md)), the mock on the analysis with the hold range from the settings and the
key to hide, and the server on the mock. The parts are put together before the server starts, so
a missing key stops the program before anything is listening.

It does not check a scenario's name: it is given a `StandInScenario`. A name a person typed is
checked where it is read, by `checkedScenario` in `src/cli/stub-flag.ts` for the command line
([cli.md](cli.md)) and by the case file's schema for the smoke suite ([evals.md](evals.md)).

## Uses

- [The helper stub](helper-stub.md): `startHelperStub`, `startHelperServer`, `StubScenario` and
  the `HelperStub` type.
- [The helper mock](helper-mock.md): `createHelperMock` and `HOLD_RANGE`.
- [The agent](agent.md): `analyseCompany`.
- [Model requests](model.md): `modelHandlerFor` and `ModelHandlerSettings`.
- [Configuration](config.md): `readHelperMockHoldRange` and `readOpenAiKey`.
- [The request log](logger.md): `createLogger`. [Alerts](alerts.md): `Alerter` and
  `TerminalChannel`.

## Used by

- [The command line](cli.md): `src/cli.ts` starts it for one run and closes it at the end, and
  lists `SCENARIOS` in the usage; `src/cli/stub-flag.ts` checks a typed name against `SCENARIOS`.
- [The smoke suite](evals.md): `src/evals/smoke-parts.ts` starts it for each pass;
  `src/evals/cases.ts` and `src/evals/pass.ts` take the scenario names and their type.

It has no test file of its own. `tests/cli/helper-stub-flag.test.ts` and the other tests in
`tests/cli/` test it through the program run as a child process, and
`tests/evals/smoke-command.test.ts` through the smoke command.

## Configuration and data

`HELPER_MOCK_SHORTEST_HOLD_MS`, `HELPER_MOCK_LONGEST_HOLD_MS` and `OPENAI_API_KEY`, for the
scenario `modelled` ([config.md](config.md)). It stores nothing.
