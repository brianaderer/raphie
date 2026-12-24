# Command line

[← Architecture index](README.md)

## Purpose

The program a person runs. `src/cli.ts` finds the command, prepares what it needs and runs it. Each
command is a file in `src/cli/`. `write-email` is the one the brief asks for, and runs when no
command is named; the others exercise the parts it is built on.

## Public interface

`npm run cli -- [flag] [command] [options]` runs the source. `npm start -- [flag] [command]
[options]` runs the compiled copy. With no command, `write-email` runs.

| Command | What it does |
|---|---|
| `write-email [--recipient '<name>'] [--company '<name>'] [--description '<text>'] [--tone direct\|warm]` | Asks the brief's four questions an option did not answer, runs the email graph ([agent.md](agent.md)) under a new run key, and prints the email alone on standard output, once, with its greeting and sign-off. On standard error: the questions, `Run: <key>`, the wait on the helper, what its hints add, each draft's status (writing, checking, passed or rejected with each issue), then the alignment score or why there is none, the key again and the log's path. |
| `help`, `--help`, `-h` | Prints the usage, exit 0. |
| `test-endpoint [url] [--body '<json>']` | Sends the body to the URL as a POST and prints the status, the attempts, the time and the answer; or, when it fails, each attempt's outcome. It asks for whichever of the two was not given, offering the helper's address and a sample body. |
| `test-model [prompt] [--instructions '<text>']` | Sends the prompt to the model, as a new run under a new key. Prints the run's key, the request's events, the text as it arrives, then the provider, model and attempts, the log file's path and the tally's figures. It asks for a prompt when none is given. The run and every attempt are stored in the database. |
| `list-checkpoints <run key>` | Prints `Run: <key>`, then the run's checkpoints, oldest first, one line each: its id, the step whose result it holds, and its UTC time to the millisecond; a copy that a resumed run began with ends `resumed from <id>`. Reads only, with no model handler. |
| `resume <run key> [--from <checkpoint id>]` | The one command that resumes a run, of either graph. Continues it from that checkpoint, or from the run's last when none is named, under the run's key, and asks nothing. A hello run prints what `test-model` prints; an email run prints what `write-email` prints: the email alone on standard output, and on standard error the key, the status lines of whatever steps run again, the alignment score, the key again and the log's path. A run with nothing left to run prints its saved result and sends nothing. |
| `show-log [file]` | Prints a log file in readable form; today's, unless a file is named. |
| `show-email [run key]` | The email viewer. With no key, lists the recorded prompts, newest first, as a numbered list, and asks which one until the answer is a number on it; when the input ends first, exits 0. With a key, asks nothing. Prints the run's key, when it was asked and its state, then: for a run with an email, its recipient, company, tone and description, a blank line and the body exactly as stored, last; for a run that succeeded with no email (every `test-model` run), its prompt, a blank line and the answer saved in its last checkpoint; for a failed run, the step it stopped at and its error, exit 1; for an unfinished run, how to resume it, exit 1. It only reads. |

`--helper-stub [scenario]` or `--helper-stub=<scenario>`, before the command, answers for the helper
from the stand-in on that scenario during this run ([helper-stub.md](helper-stub.md)). With no
scenario it plays `as-specified`. Without the flag, a command that asks the helper (`write-email`,
`test-endpoint`, and `resume`, since an email run resumed before its hints were saved asks the
helper again; marked `asksTheHelper` in its `Command`) still gets the stand-in: on the scenario
`HELPER_STUB` names, else on `modelled`. Only when a person set `HELPER_URL`, and neither the
flag nor `HELPER_STUB` names a scenario, is that address asked and no stand-in started. A
`HELPER_STUB` that is no scenario ends the program with exit code 2, naming the variable and the
scenarios. The scenario `modelled` is the helper mock
([helper-mock.md](helper-mock.md)), which makes one real model call per helper request and needs
`OPENAI_API_KEY`; without it the program stops with exit code 2, naming the variable, before the
stand-in starts.

| Exit code | Meaning |
|---|---|
| 0 | The command did what was asked. |
| 1 | It was understood, and what it tried failed; or the database it needs could not be made ready. |
| 2 | It was written wrong, or a setting is wrong or missing. |

A run key that no run has, or a checkpoint id the run does not have, is a 2, and the message names it, with nothing printed before it. So is a new run given a key a run already has; no command gives a new run a key of the person's choosing yet, so today only the code path holds it. An option that the command does not have, such as `--bogus`, is a 2, and the message names it. So is
`--helper-stub` written after the command. A URL that carries a name and password is a 2 as well, given to
`test-endpoint` or in a setting, and so is a malformed OpenAI key when `test-model` needs it. Neither
message repeats the value.

## How it works

**`src/cli.ts`** takes the flag off the front, through `src/cli/stub-flag.ts`, looks the command up in its list, loads `.env`, reads
the settings, works out the stand-in's scenario (`scenarioFor`: the flag's, else for a command
that asks the helper the one `readHelperStubScenario` gives, else `modelled` when the settings
hold no helper address) and starts the stand-in when there is one. It hands the command a
`CommandContext`: the settings, with the helper's address already the stand-in's when there is
one, the environment, for settings that only some commands need, the name of the scenario being
played, if any, and `withDatabase(work)`, which opens the database ([database.md](database.md)),
does the work with it and closes it, stopping the tool's own Postgres if this run started it. Only a
command that uses the database calls it, so no other waits for Postgres. It closes the stand-in at
the end. A command line that names no command runs `write-email`; `help` prints the usage to standard output before any
setting is read; an unknown command prints it to standard error, with exit code 2. An error that a person must correct is
printed as its message alone, with exit code 2. The database's start-up errors are printed as their
message alone, with exit code 1. Any other error is left to stop the program.

**The stand-in** is started by `startHelperStandIn(scenario, settings)` in
`src/helper-stand-in/helper-stand-in.ts` ([helper-stand-in.md](helper-stand-in.md)), once `src/cli.ts` has checked the scenario's name (`src/cli/stub-flag.ts`). For the
stub's scenarios it starts the stub. For `modelled` it puts the mock together, in this order: the
model handler, the company analysis on it ([agent.md](agent.md)), the mock on the analysis with
the hold range from the settings and the key to hide, and the server on the mock. The mock's
model calls are written to a log of its own run in the same file as the command's.

**The model handler** is put together by `modelHandlerFor(settings, { logger, alerter })` in
`src/model/handler-from-settings.ts` ([model.md](model.md)), for `RunOutput` (`test-model`, a hello run's resume), `EmailRunPrinter`
(`write-email`, an email run's resume) and the mock, each of which makes its own logger and
terminal alerter: the OpenAI provider with its key,
limits and address, the first-candidate chooser, the tally, the terminal alerts and the requester.

**Printing a run.** `RunOutput` (`src/cli/run-output.ts`) is made before anything is asked, so a
missing key is said first: it makes the logger and puts the model request handler together, and
prints the log's path and the tally once the work is done, failed or not, unless it failed with an
error for the person to fix. `RunLine` prints `Run: <key>` once, at the run's first event or as
it ends, so an error raised before the run is under way is said alone. `RequestStatusPrinter`
prints a request's status lines and its text as it arrives, through a `SecretValueStream`
([logger.md](logger.md)) given the settings' secret values, so a key the model repeats is not
shown even when it arrives split across pieces; what the stream held back is printed before the
next status line. Every other print of a model's text removes the same values with
`withSecretValuesRemoved`: a hello run's saved answer (`src/cli/hello-run.ts`), the email and the
last rejected draft (`src/cli/email-outcome.ts`, whose `showEmail` and `showFailure` take the
secret values), and everything `show-email` prints. A failed request's message and each
attempt's line (`printRequestFailure` in `src/cli/attempts.ts`, for `test-model`, `test-endpoint`
and `write-email`, whose model and helper failures both go through it) are printed the same way, since a service may repeat a key in its error body. `HelloRunPrinter`
(`src/cli/hello-run.ts`, for `test-model` and a hello run's resume) and `EmailRunPrinter`
(`src/cli/email-run.ts`, for `write-email` and an email run's resume; it makes its own logger,
handler and helper client, and prints the run line on standard error) make the recorder and the
saver, run what the command hands them, and print the result. An error for the
person to fix (`isForThePersonToFix`, `src/cli/command.ts`: a usage error, a bad setting, a run
key or checkpoint id that names nothing, a new run under a key already used) is passed up to end
with exit 2; any other failure of the run is printed with its attempts and ends with exit 1.

**`resume`** (`src/cli/resume.ts`) reads its options through `parsedArguments`, reads the run's
row to confirm the key and learn its graph, and hands `resumeHello` or `resumeEmail` to that
graph's printer, both of which go through `resumeRun` ([agent.md](agent.md)). No other command
resumes or has a resume option. **`test-model`** makes a run key and runs the agent's hello graph under it
([agent.md](agent.md)), which records the run, stores each attempt of the model call with what was
sent, what came back, and when it was sent and answered, and marks the run succeeded or failed. The
command makes the recorder with the settings' secret values, so that none of them is stored
([database.md](database.md)). The model handler is put together before the database is opened, so
without a key the command stops before any database is started.

**`write-email`** (`src/cli/write-email.ts`) reads its options first (`src/cli/email-inputs.ts`:
an empty value, a tone other than direct or warm, a positional word, or an option it does not
have, `--resume` among them, is a `UsageError`), then the OpenAI key, then opens the database, and
only then asks
(`src/cli/email-questions.ts`), so nothing is typed into a run that cannot be saved. An answer is
trimmed; an empty one, or a tone other than the two, is refused with the reason and asked again;
input that ends first is a `UsageError` naming the question. It always starts a new run, under a
new key. `EmailRunPrinter` builds the handler, which also makes the alignment score's embeddings
request, and the helper's client with one alerter for both, and hands `writeEmail` a listener: `src/cli/email-status.ts` turns the run's events into the status
lines, never printing a token, and starts a timer on each attempt at the helper so a wait past
`HELPER_SLOW_ALERT_MS` prints `Still waiting on the helper` while it goes on.
`src/cli/email-outcome.ts` prints the email, or the run's failure: the helper's, as
`No email: the helper was unavailable, and no email is written without its answer.` (or, for an
answer that is not an object of hints, that the helper's answer could not be read), then why,
each attempt and the command that resumes it, `resume <key>`, with exit code 1 and nothing on
standard output; the model's, with each attempt and the same command; a model that answered
with no text, or a condition that raised, by its message, with the same; every draft
rejected, with the last draft labelled as rejected and not an email, line by line, and its issues.
Any other error is raised. The key and the log's path are printed last, on every ending once the
run is named. The email is in the `emails` table by then: the graph's last step stores it before
the run is marked succeeded ([agent.md](agent.md)).

**`show-email`** (`src/cli/show-email.ts`) reads through the database's two viewer queries
([database.md](database.md)) and, for what only a run's checkpoints hold, through `savedRun`
([agent.md](agent.md)), which reads the run with the graph its row names (a hello run's answer, an
email run's email, or the step either stopped at), on a saver opened with `savedCheckpointsIn`,
which sets up no table, so it writes nothing. `list-checkpoints` reads the history the same way. It makes no model handler and reads no OpenAI key. The body is written
with `process.stdout.write`, so no line end is added after it. An email run that stored its
email is shown from its row, under `To:`, `Tone:` and `Description:` lines; only a run with no
row (a hello run, or an email run recorded before the graph stored its email) is shown from what
its graph saved, under a `Prompt:` line.

**A command** is an object with a name, its usage, a summary and a `run` function that answers with
the exit code (`src/cli/command.ts`). A new command is added to the list in `src/cli.ts`.
Its options are read through `parsedArguments`, in the same file, which turns an option the command
does not have into a `UsageError`: the kind of error that is printed as a message and ends with a 2.

**The flag** is read by `src/cli/stub-flag.ts`. `withoutStubFlag` separates it from the rest of the
command line: a word after it is the scenario, unless it is a command's name. `checkedScenario`
refuses a name that is not a scenario and lists those that are.

**Questions** are asked by the `Terminal` class in `src/cli/ask.ts`, with Node's `readline`. Pressing
Return takes the default shown in square brackets. Questions are written to standard error. Lines
that are piped in all at once are kept until they are asked for. `ask` gives its default once the
input has ended; `answerTo` takes no default and raises `InputEndedError` instead, so an ended input
is never taken for an empty answer (`write-email` takes it as a `UsageError`, `show-email` as the
person leaving). When input is not a terminal, nothing is echoed, so the question's line is ended
by the module.

**Output.** Results go to standard output; questions, failures and alerts go to standard error. The
commands that make a request print the log file's path after the result, whether it worked or not.
`test-model` and a hello run's `resume` print the tally's figures after the path, so that a fault in reading them cannot cost the
person the path. When the stand-in is answering, `test-endpoint` says so before it sends, and `write-email` and
`resume` say so before the helper is asked (`standInLine` in `src/cli/command.ts`).

`src/cli/attempts.ts` prints a failed request's attempts, for those commands and `write-email`.
`src/model/handler-from-settings.ts` puts the model request handler together for every command that calls
a model (through `RunOutput` and `EmailRunPrinter`), reading the OpenAI key first.

## Uses

- [Configuration](config.md), [the agent](agent.md), [the database](database.md), [the request log](logger.md), [the requester](requester.md),
  [events](events.md), [alerts](alerts.md), [model requests](model.md),
  [the helper's client](helper.md), [the guards](guards.md) (their errors and the alignment score's
  shape), [the helper stub](helper-stub.md) and [the stand-in's starter and scenario names](helper-stand-in.md).
- Node's `readline`, for questions, and `parseArgs`, for options.

## Used by

- `npm run cli`, through `tsx`, and `npm start`, through the copy compiled to `dist/`.
- The tests in `tests/cli/`, which run it as a real child process (`tests/support/run-cli.ts`). The
  child runs in an empty folder and is given none of the developer's `HELPER_`, `OPENAI_`, `LOG_` or
  `DATABASE_` settings. The helper's, OpenAI's and the database's addresses point at a local port that nothing answers, unless the
  test gives its own. `tests/cli/stub-flag.test.ts` tests the flag's functions directly, and
  `tests/cli/email-outcome.test.ts` the failure a condition's code raising, which no process run
  can cause. `write-email`'s tests (`tests/cli/write-email.test.ts`,
  `tests/cli/write-email-questions.test.ts`) and the email part of `tests/cli/resume.test.ts` answer as
  OpenAI from `tests/support/openai-stand-in.ts`, which serves the model's and the embeddings'
  requests from lists of their own.
- The end-to-end cases in `tests/e2e/` ([e2e.md](e2e.md)), which run it as its own process too.

## Configuration and data

It holds none. `scripts/build-if-stale.js` runs before `npm start` and compiles when `dist/cli.js`
is missing or older than the newest file in `src/`. `npm run build` compiles, then runs
`scripts/copy-prompts.js`, which copies every folder named `prompts` under `src/` (the prompt
texts) to the same place under `dist/`.
