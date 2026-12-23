# Command line

[← Architecture index](README.md)

## Purpose

The program a person runs. `src/cli.ts` finds the command, prepares what it needs and runs it. Each
command is a file in `src/cli/`. Today the commands exercise the parts the email will be built
on; the command that writes the email does not exist yet.

## Public interface

`npm run cli -- [flag] <command> [options]` runs the source. `npm start -- [flag] <command>
[options]` runs the compiled copy.

| Command | What it does |
|---|---|
| `test-endpoint [url] [--body '<json>']` | Sends the body to the URL as a POST and prints the status, the attempts, the time and the answer; or, when it fails, each attempt's outcome. It asks for whichever of the two was not given, offering the helper's address and a sample body. |
| `test-model [prompt] [--instructions '<text>']` | Sends the prompt to the model. Prints the run's key, the request's events, the text as it arrives, then the provider, model and attempts, the log file's path and the tally's figures. It asks for a prompt when none is given. The run and every attempt are stored in the database. |
| `show-log [file]` | Prints a log file in readable form; today's, unless a file is named. |

`--helper-stub [scenario]` or `--helper-stub=<scenario>`, before the command, answers for the helper
from a stand-in during this run ([helper-stub.md](helper-stub.md)). With no scenario it plays
`as-specified`. It wins over `HELPER_URL`. The scenario `modelled` is the helper mock
([helper-mock.md](helper-mock.md)), which makes one real model call per helper request and needs
`OPENAI_API_KEY`; without it the program stops with exit code 2, naming the variable, before the
stand-in starts.

| Exit code | Meaning |
|---|---|
| 0 | The command did what was asked. |
| 1 | It was understood, and what it tried failed; or the database it needs could not be made ready. |
| 2 | It was written wrong, or a setting is wrong or missing. |

An option that the command does not have, such as `--bogus`, is a 2, and the message names it. So is
`--helper-stub` written after the command. A URL that carries a name and password is a 2 as well, given to
`test-endpoint` or in a setting, and so is a malformed OpenAI key when `test-model` needs it. Neither
message repeats the value.

## How it works

**`src/cli.ts`** takes the flag off the front, through `src/cli/stub-flag.ts`, looks the command up in its list, loads `.env`, reads
the settings and starts the stand-in when it was asked for. It hands the command a
`CommandContext`: the settings, with the helper's address already the stand-in's when there is
one, the environment, for settings that only some commands need, the name of the scenario being
played, if any, and `withDatabase(work)`, which opens the database ([database.md](database.md)),
does the work with it and closes it, stopping the tool's own Postgres if this run started it. Only a
command that uses the database calls it, so no other waits for Postgres. It closes the stand-in at
the end. An unknown command, or none, prints the usage. An error that a person must correct is
printed as its message alone, with exit code 2. The database's start-up errors are printed as their
message alone, with exit code 1. Any other error is left to stop the program.

**The stand-in** is started by `startHelperStandIn(scenario, settings)` in
`src/cli/helper-stand-in.ts`, which checks the scenario's name (`src/cli/stub-flag.ts`). For the
stub's scenarios it starts the stub. For `modelled` it puts the mock together, in this order: the
model handler, the company analysis on it ([agent.md](agent.md)), the mock on the analysis with
the hold range from the settings and the key to hide, and the server on the mock. The mock's
model calls are written to a log of its own run in the same file as the command's.

**The model handler** is put together by `modelHandlerFrom(settings, logger)` in
`src/cli/model-handler.ts`, for both `test-model` and the mock: the OpenAI provider with its key,
limits and address, the first-candidate chooser, the tally, the terminal alerts and the requester.

**`test-model`** makes a run key, prints `Run: <key>`, and runs the agent's hello graph under it
([agent.md](agent.md)), which records the run, stores each attempt of the model call with what was
sent, what came back, and when it was sent and answered, and marks the run succeeded or failed. The
command makes the recorder with the settings' secret values, so that none of them is stored
([database.md](database.md)). The model handler is put together before the database is opened, so
without a key the command stops before any database is started.

**A command** is an object with a name, its usage, a summary and a `run` function that answers with
the exit code (`src/cli/command.ts`). A new command is added to the list in `src/cli.ts`.
Its options are read through `parsedArguments`, in the same file, which turns an option the command
does not have into a `UsageError`: the kind of error that is printed as a message and ends with a 2.

**The flag** is read by `src/cli/stub-flag.ts`. `withoutStubFlag` separates it from the rest of the
command line: a word after it is the scenario, unless it is a command's name. `checkedScenario`
refuses a name that is not a scenario and lists those that are.

**Questions** are asked by the `Terminal` class in `src/cli/ask.ts`, with Node's `readline`. Pressing
Return takes the default shown in square brackets. Lines that are piped in all at once are kept
until they are asked for, and a question asked after the input has ended takes its default.

**Output.** Results go to standard output; failures and alerts go to standard error. The two
commands that make a request print the log file's path after the result, whether it worked or not.
`test-model` prints the tally's figures after the path, so that a fault in reading them cannot cost the
person the path. When the stand-in is answering, `test-endpoint` says so before it sends.

`src/cli/attempts.ts` prints a failed request's attempts, for both of those commands.

## Uses

- [Configuration](config.md), [the agent](agent.md), [the helper mock](helper-mock.md), [the database](database.md), [the request log](logger.md), [the requester](requester.md),
  [events](events.md), [alerts](alerts.md), [model requests](model.md) and
  [the helper stand-in](helper-stub.md).
- Node's `readline`, for questions, and `parseArgs`, for options.

## Used by

- `npm run cli`, through `tsx`, and `npm start`, through the copy compiled to `dist/`.
- The tests in `tests/cli/`, which run it as a real child process (`tests/support/run-cli.ts`). The
  child runs in an empty folder and is given none of the developer's `HELPER_`, `OPENAI_`, `LOG_` or
  `DATABASE_` settings. The helper's, OpenAI's and the database's addresses point at a local port that nothing answers, unless the
  test gives its own. `tests/cli/stub-flag.test.ts` tests the flag's functions directly.

## Configuration and data

It holds none. `scripts/build-if-stale.js` runs before `npm start` and compiles when `dist/cli.js`
is missing or older than the newest file in `src/`.
