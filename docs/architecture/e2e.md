# End-to-end tests

[← Architecture index](README.md)

This is a first version: the framework and the basic cases, with the cases of the one resume. It
is expected to be improved on. A fuller version adds a check against the real helper, which no
case calls; a case whose recording holds a rejected draft and its rewrite; and more cases than
the basics. What should be built is
`plans/16-end-to-end-tests.md`.

## Purpose

`tests/e2e/` runs the program as a person runs it, as its own process (`tests/support/run-cli.ts`),
with nothing inside it replaced. Only the model provider is either the real service or a
recording of it. There are three paths:

- **cold**: a local server plays the case's recording to the program. No key, no network. It pins
  what the program prints, and CI runs it;
- **hot**: the program calls the real model. Run by hand only;
- **record**: a hot run through a local server that forwards to the real model and keeps every
  exchange, then writes the case's recording again.

## Public interface

| Name | File | What it does |
|---|---|---|
| `readEndToEndPath(environment)` | `tests/e2e/support/mode.ts` | The path from `E2E_MODE` (cold when unset), with the key for hot and record. Raises `EndToEndModeError` for another value, for hot or record when `CI` is set, and for hot or record with no `OPENAI_API_KEY`. |
| `runEndToEndCase(case, path, environment)` | `tests/e2e/support/end-to-end-case.ts` | Runs an `EndToEndCase` (a name, a command line, the checks of a live run, and optionally: the commands that follow it, `followedBy`, each made from what the ones before it printed; what each command was to send the provider, `checkRequests`; how to read its stored run) on the path, with the settings given, checks it as that path does, and answers with the last command's result. |
| `ReplayServer` | `tests/e2e/support/replay-server.ts` | Serves a recording. `requests` holds every request it received, matched or not, in order. `checkTheRunMatchedTheRecording()` raises `StaleRecordingError` when a request matched nothing or an exchange was never asked for. |
| `RIVERLINE`, `APEXPAY`, `STEADY_SETTINGS`, `writeEmailCommandLine(scenario, inputs)`, `checkEveryEmailHolds(result, inputs)` | `tests/e2e/support/email-case.ts` | What the email cases share: the brief's two examples, the settings that keep a replay steady, the `write-email` command line with the helper's stand-in, and what holds of every email. |
| `RecordingServer` | `tests/e2e/support/recording-server.ts` | Forwards to an address and keeps each exchange in `exchanges`. |
| `readRecording`, `writeRecording` | `tests/e2e/support/recording-file.ts` | Read a case's file, or refuse with `NoRecordingError` and the command that records it; write one through a temporary file, or refuse with `RecordingHoldsSecretError` naming the setting whose value it holds. |
| `outcomeLines(printed)`, `placeholdersIn(lines)` | `tests/e2e/support/outcome.ts` | What was printed, by line, with ids, durations (a fraction included), a checkpoint's time, the log's path and a local server's port as placeholders; the second applies them to lines already split, and changes nothing already replaced. |
| `storedRunOf(databaseUrl, runKey)`, `runKeyPrinted(result)` | `tests/e2e/support/stored-run.ts` | What the database holds of a run, without what differs by run; the run's key from standard error. |
| `checkRunAndItsEmailAreStored(databaseUrl, { runKey, inputs, standardOutput })` | `tests/e2e/support/stored-email.ts` | Asserts from Postgres itself, not from a recording: one run row under the key, succeeded, with no failure, holding the four inputs; and exactly one email row whose body, with the line end the program prints after it, is standard output, and whose recipient, company, tone and description are the inputs. No end-to-end case calls it yet; `tests/e2e/stored-email.test.ts` holds it against rows it plants. |
| `secretShapesIn(text)` | `tests/e2e/support/secret-shapes.ts` | Which shapes of a secret a text holds: an Authorization field, a block of headers, a value of the form of an OpenAI key. |
| `firstDifference(recorded, sent)` | `tests/e2e/support/first-difference.ts` | Where two bodies first differ, and a stretch of each side there. |
| `Recording` and its parts | `tests/e2e/support/recording.ts` | The shape of a recording file. |

## How it works

**A recording** is one file per case, `tests/e2e/recordings/<case name, with dashes>.json`: the
case's name, when and from which commit it was recorded, every exchange in order, and the
outcome. An exchange keeps the request's method, path and body, and the answer's status, content
type, and body, or for a streamed answer its server-sent events by name and data, and any block
with no data (a comment such as `: keep-alive`) as its text. No header of either is kept. The
outcome is the exit code, the lines of standard output and standard error as `outcomeLines` gives
them, and for a case that reads it the stored run. For a case of several commands, it is what the
last command printed, with each command before it, in order, under `commandsBefore`, and the
exchanges are every command's, in the order sent. The cold path applies the placeholders to the
recorded lines again before comparing.

**Cold.** The program gets the replay server's address as `OPENAI_BASE_URL` and a well-formed
value that is not a key, so no production code knows it is being tested. A request matches the
first exchange not yet served with the same method, path and body (compared as parsed JSON).
Headers take no part. A request that matches nothing gets 404, which the requester does not
retry, so the program ends at once. After the run the test fails if any request missed, naming
the request, the nearest recorded exchange, the first place their bodies differ, and the command
to record again; then it gives the case the requests each command sent, for `checkRequests`;
then it compares the outcome with the recording's. A resume that sends a request the recording
does not hold, such as a finished run resumed that calls the model, is such a miss.

**Hot** gives the program the real key and the provider's own address, and runs the case's live
checks, which hold whatever the model writes. The case whose helper is always unavailable has
live checks of its own: exit code 1, nothing on standard output, the line saying no email was
written because the helper was unavailable, and no draft. It makes no model request, so its
recording holds no exchange and the cold path compares its outcome alone.

**Record** puts a `RecordingServer` in front of the real provider, runs the live checks and
`checkRequests`, and only then writes the file. Before writing, the text is searched for every secret value the program's
settings name (`readSettings` in `src/config/config.ts`); one found means nothing is written.

**Where the runs are collected.** `vitest.config.ts` leaves out `tests/**/*.e2e.test.ts`;
`vitest.e2e.config.ts` collects only those, with the tests' Postgres
(`tests/support/database-cluster.ts`) and a two-minute limit per test. The module's own tests
(`tests/e2e/*.test.ts`) run with `npm test`. `tests/e2e/collection.test.ts` holds the split, and
`tests/e2e/recordings-hold-no-secret.test.ts` reads every committed recording.

## Uses

`tests/support/run-cli.ts`, `tests/support/database.ts`, `tests/support/scratch-folder.ts`;
`readSettings` from `src/config/config.ts`; Node's `http` and `fetch`; `vitest`. The resume cases
also use `runQuery` (`tests/support/database.ts`), to count the runs recorded, and a
`ReplayServer` with no exchanges for the run key no run has. The email cases
also use `EMAIL_CONDITIONS` (`src/agent/email-graph.ts`), `salutationFrame`
(`src/agent/salutation.ts`) and `paragraphsOf`, `bodyOfEmail` (`src/evals/paragraphs.ts`) for
their live checks. The module's own
tests also use `tests/support/local-server.ts`, `tests/support/model-handler.ts` and
`tests/support/openai-stream.ts`.

## Used by

`npm run test:e2e`, `npm run test:e2e:hot`, `npm run test:e2e:record` (`package.json`);
`npm run check`; the "End-to-end tests, from recordings" step of `.github/workflows/checks.yml`.

## Configuration and data

| Setting | Read by | Meaning |
|---|---|---|
| `E2E_MODE` | `tests/e2e/support/mode.ts` | `cold` (or unset), `hot` or `record`. The scripts set it. |
| `OPENAI_API_KEY` | the same | Needed for hot and record only; handed to the program for those runs. |
| `CI` | the same | When present, hot and record refuse to run. |

The cases are `tests/e2e/*.e2e.test.ts`: `tests/e2e/write-email.e2e.test.ts` (three email cases,
each through the program's `--helper-stub` flag, with both slow-alert limits set beyond any
answer and the helper's retries cut to two), `tests/e2e/test-model.e2e.test.ts` (one) and
`tests/e2e/resume.e2e.test.ts` (five: four recorded, of several commands each, and one, a run
key no run has, that needs no recording; `plans/16-end-to-end-tests.md`, The resume cases). Each
test's name is written out and is the case's name, since the test runner reads names as written;
the recording is `tests/e2e/recordings/<name in lower case, with dashes>.json`.
