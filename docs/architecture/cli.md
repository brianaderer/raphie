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
| `test-model [prompt] [--instructions '<text>']` | Sends the prompt to the model, as a new run under a new key. Prints the run's key, the request's events, the text as it arrives, then the provider, model and attempts, the log file's path and the tally's figures. It asks for a prompt when none is given. The run and every attempt are stored in the database. |
| `list-checkpoints <run key>` | Prints `Run: <key>`, then the run's checkpoints, oldest first, one line each: its id, the step whose result it holds, and its UTC time to the millisecond; a copy that a resumed run began with ends `resumed from <id>`. Reads only, with no model handler. |
| `resume <run key> [--from <checkpoint id>]` | The one command that resumes a run, of either graph. Continues it from that checkpoint, or from the run's last when none is named, under the run's key, and asks nothing. A hello run prints what `test-model` prints; an email run prints the helper's and the guards' status lines and each request's events (never a draft's text), then the email, the drafts it took, the provider and the model, the log's path and the tally. A run with nothing left to run prints its saved result and sends nothing. |
| `show-log [file]` | Prints a log file in readable form; today's, unless a file is named. |
| `show-email [run key]` | The email viewer. With no key, lists the recorded prompts, newest first, as a numbered list, and asks which one until the answer is a number on it; when the input ends first, exits 0. With a key, asks nothing. Prints the run's key, when it was asked and its state, then: for a run with an email, its recipient, company, tone and description, a blank line and the body exactly as stored, last; for a run that succeeded with no email (every `test-model` run), its prompt, a blank line and the answer saved in its last checkpoint; for a failed run, the step it stopped at and its error, exit 1; for an unfinished run, how to resume it, exit 1. It only reads. |

`--helper-stub [scenario]` or `--helper-stub=<scenario>`, before the command, answers for the helper
from a stand-in during this run ([helper-stub.md](helper-stub.md)). With no scenario it plays
`as-specified`. It wins over `HELPER_URL`.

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
the settings and starts the stand-in when it was asked for. It hands the command a
`CommandContext`: the settings, with the helper's address already the stand-in's when there is
one, the environment, for settings that only some commands need, the name of the scenario being
played, if any, and `withDatabase(work)`, which opens the database ([database.md](database.md)),
does the work with it and closes it, stopping the tool's own Postgres if this run started it. Only a
command that uses the database calls it, so no other waits for Postgres. It closes the stand-in at
the end. An unknown command, or none, prints the usage. An error that a person must correct is
printed as its message alone, with exit code 2. The database's start-up errors are printed as their
message alone, with exit code 1. Any other error is left to stop the program.

**Printing a run.** `RunOutput` (`src/cli/run-output.ts`) is made before anything is asked, so a
missing key is said first: it makes the logger and puts the model request handler together, and
prints the log's path and the tally once the work is done, failed or not, unless it failed with an
error for the person to fix. `RunLine` prints `Run: <key>` once, at the run's first event or as
it ends, so an error raised before the run is under way is said alone. `RequestStatusPrinter`
prints a request's status lines and its text as it arrives. `HelloRunPrinter`
(`src/cli/hello-run.ts`, for `test-model` and a hello run's resume) and `EmailRunPrinter`
(`src/cli/email-run.ts`, for an email run's resume; it also makes the helper client) make the
recorder and the saver, run what the command hands them, and print the result. An error for the
person to fix (`isForThePersonToFix`, `src/cli/command.ts`: a usage error, a bad setting, a run
key or checkpoint id that names nothing, a new run under a key already used) is passed up to end
with exit 2; any other failure of the run is printed with its attempts and ends with exit 1.

**`resume`** (`src/cli/resume.ts`) reads its options through `parsedArguments`, reads the run's
row to confirm the key and learn its graph, and hands `resumeHello` or `resumeEmail` to that
graph's printer, both of which go through `resumeRun` ([agent.md](agent.md)). No other command
resumes or has a resume option. **`test-model`** makes a run key and runs the agent's hello graph under it
([agent.md](agent.md)), which records the run, stores each attempt of the model call with what was
sent, what came back, and when it was sent and answered, and marks the run succeeded or failed.

**`show-email`** (`src/cli/show-email.ts`) reads through the database's two viewer queries
([database.md](database.md)) and, for what only a run's checkpoints hold, through `savedRun`
([agent.md](agent.md)), which reads the run with the graph its row names (a hello run's answer, an
email run's email, or the step either stopped at), on a saver opened with `savedCheckpointsIn`,
which sets up no table, so it writes nothing. `list-checkpoints` reads the history the same way. It makes no model handler and reads no OpenAI key. The body is written
with `process.stdout.write`, so no line end is added after it.

**A command** is an object with a name, its usage, a summary and a `run` function that answers with
the exit code (`src/cli/command.ts`). A new command is added to the list in `src/cli.ts`.
Its options are read through `parsedArguments`, in the same file, which turns an option the command
does not have into a `UsageError`: the kind of error that is printed as a message and ends with a 2.

**The flag** is read by `src/cli/stub-flag.ts`. `withoutStubFlag` separates it from the rest of the
command line: a word after it is the scenario, unless it is a command's name. `checkedScenario`
refuses a name that is not a scenario and lists those that are.

**Questions** are asked by the `Terminal` class in `src/cli/ask.ts`, with Node's `readline`. Pressing
Return takes the default shown in square brackets. `answer(question)` takes no default: it gives the
line as typed, trimmed, and raises `InputEndedError` when the input ends before one comes, which
`show-email` takes as the person leaving. Lines that are piped in all at once are kept
until they are asked for, and a question asked after the input has ended takes its default.

**Output.** Results go to standard output; failures and alerts go to standard error. The two
commands that make a request print the log file's path after the result, whether it worked or not.
`test-model` prints the tally's figures after the path, so that a fault in reading them cannot cost the
person the path. When the stand-in is answering, `test-endpoint` says so before it sends.

`src/cli/attempts.ts` prints a failed request's attempts, for both of those commands.

## Uses

- [Configuration](config.md), [the agent](agent.md), [the database](database.md), [the request log](logger.md), [the requester](requester.md),
  [events](events.md), [alerts](alerts.md), [model requests](model.md) and
  [the helper stand-in](helper-stub.md).
- Node's `readline`, for questions, and `parseArgs`, for options.

## Used by

- `npm run cli`, through `tsx`, and `npm start`, through the copy compiled to `dist/`.
- The tests in `tests/cli/`, which run it as a real child process (`tests/support/run-cli.ts`). The
  child runs in an empty folder and is given none of the developer's `HELPER_`, `OPENAI_` or `LOG_`
  settings. The helper's and OpenAI's addresses point at a local port that nothing answers, unless the
  test gives its own. `tests/cli/stub-flag.test.ts` tests the flag's functions directly.

## Configuration and data

It holds none. `scripts/build-if-stale.js` runs before `npm start` and compiles when `dist/cli.js`
is missing or older than the newest file in `src/`. `npm run build` compiles, then runs
`scripts/copy-non-typescript-files.js`, which copies every file under `src/` that is not
TypeScript (the prompt texts) to the same place under `dist/`.
