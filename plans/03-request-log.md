# 03 — Request log

[← Index](00-index.md) · [01 Requester](01-requester.md) · [02 Command line](02-command-line.md) · [04 Groundwork](04-groundwork.md) · [Open questions](90-open-questions.md)

## Goal

A logger that writes to files on disk that outlive the run, and a complete record in them of
every request the tool makes.

The files are created when missing, the levels are the standard ones, and every request, every
attempt and every response is recorded.

It is a separate module from the requester: the requester reports what happened, the logger
decides how it is written. Any later module logs through the same interface, and
`AGENTS.md`, rule 9, already requires that every model call can be rebuilt from its record, so
the OpenAI call will use it too.

## Flow

```mermaid
flowchart TD
  A[a module logs an event at a level] --> B{does the log folder exist?}
  B -- "no" --> C[create it] --> D
  B -- "yes" --> D{is the level at or above the configured least level?}
  D -- "no" --> Z[dropped]
  D -- "yes" --> E[remove secret values from the event]
  E --> F[append one line of JSON to the file, written through before returning]
  F -- "the write fails" --> X[say so on standard error, once; the tool's work goes on]
```

## Data model

**Files.** One line of JSON per event, appended, in `logs/` at the root of the clone, one file per day named by the date (decided). The
day is UTC, as the times in the lines are; a run that crosses midnight keeps the file it opened
*(proposed)*. The folder and file are created when missing. Git ignores `logs/`. Nothing in the tool
deletes, truncates or rotates a log (`AGENTS.md`, rule 8).

**Levels**, the standard six, least to most severe: `trace`, `debug`, `info`, `warn`, `error`,
`fatal`. The least level written is configuration, `LOG_LEVEL`, default `debug`, and the folder is
`LOG_DIRECTORY`, default `logs/` *(names proposed)*, both read by `src/config/` (plate 04), so that
everything below is on disk without being asked for.

**Every line** carries: the time (ISO 8601, UTC), the level, the event's name, the id of the run
(one per start of the program), and the id of the request it belongs to when there is one.

**The events of one request**, which is what "every request, attempt, and response" becomes:

| Event | Level | Holds |
|---|---|---|
| request started | `info` | request id, idempotency key, method, URL, headers, body, the policy |
| attempt started | `debug` | request id, attempt number |
| attempt answered | `debug` for 2xx, `warn` otherwise | attempt number, status, response headers, the whole body, time taken |
| attempt failed | `warn` | attempt number, whether it hit its own time limit, was cut short by the total, or the connection failed; the error's text, time taken |
| retry scheduled | `debug` | attempt number, the wait chosen, budget remaining |
| request succeeded | `info` | number of attempts, total time, status |
| request failed | `error` | the kind of failure, number of attempts, total time |

Bodies are written whole, never shortened or sampled.

**Secrets.** No secret reaches the log (`AGENTS.md`, rule 8). Two guards, in this order of
weight:
- **By value.** The program knows the values of its own secrets: every variable named as a
  secret in `src/config/config.ts`, today `OPENAI_API_KEY`. Each finished line is searched
  for those exact values just before it is written, and each is replaced by its length. This
  holds whatever carried the value: a header, an error's text, a service's answer that
  repeats the key back, or data of any shape. A value shorter than eight characters is not
  searched for, since it could be an ordinary word.
- **By name.** For secrets that are not ours and so cannot be known in advance, the value of
  any field named `Authorization`, `Proxy-Authorization`, `Cookie`, `Set-Cookie`, `X-Api-Key`,
  `Api-Key` or `OPENAI_API_KEY` is replaced by its length, whatever its capitalisation.

A secret that could not be hidden reliably is refused when settings are read, without being
repeated: a key that is not one line of printable characters, and a URL that carries a name
and password. A value nested more than a hundred deep is cut off, and one that cannot be read
is written as unreadable, so that no value can cost its line. `Idempotency-Key` is not a
secret and is written whole: the record must show that attempts shared one key.

## Edge contracts

**Modules to the logger** *(proposed)*. `createLogger({ directory, leastLevel })` in
`src/logger/` returns an object with one function per level, each taking an event name and its
fields, and the full path of the file it is writing. The logging package is wrapped behind this interface.

**Durability.** Each line is written through to the file before the call returns, so a run that
crashes or is interrupted still leaves every event up to that point. For a command-line tool
that makes a handful of requests, the cost in speed is nothing a person would notice.

**Failure.** A logger that cannot write does not stop the tool, and does not fail silently: it
says so on standard error.

**Package** (decided). `pino` (10.4.0). It writes one line of JSON per event and nothing else:
the event's fields are structured data, which is what makes the log searchable and complete.

**Reading the log as a person** (decided; the form is *(proposed)*). The log module also holds a
reader, `src/logger/` function `renderLogLine`, which turns one JSON line into readable text:
the local time, the level, the event in words, the request id shortened, then the fields that
matter for that event, with a body indented beneath. A line it cannot parse is printed as it is,
marked, never dropped. The command line has a second command for this (decided; plate 02), `show-log [file]`, which prints a log file through the reader (default: today's). The file on disk stays JSON; the readable form is only a view.

## Tests

File: `tests/logger/logger.test.ts`, `vitest` (decided, plate 04), each writing to a
temporary folder of its own and reading the real file back.

- a folder that does not exist is created, and the first event is in the file;
- a second logger on the same file appends and the earlier lines are still there;
- every line parses as JSON and has the time, level, event name and run id;
- an event below the least level is not written, and one at it is;
- each of the six levels writes its own name;
- an `Authorization` header's value is not in the file, and its length is;
- an `Idempotency-Key` header's value is in the file whole;
- a large body is written whole;
- a line is in the file as soon as the call returns, with no close or flush;
- a folder that cannot be written produces a message on standard error and no exception.

- the reader prints a request's events in order, each with its level and time;
- the reader prints a line that is not JSON unchanged and marked, and carries on;
- every event name the logger can write has a readable form (a new event without one fails).

The requester's tests (plate 01) prove the sequence of events for a request.

## Rollout

1. The module and its tests.
2. Wired into the requester; checked by reading the log after a `test-endpoint` run.

## Open in this plan

- OPEN-19 is resolved: see Decided.
- OPEN-21 *(gap, not an owner call)*: a secret can still reach the log in pieces or in another
  form, since each finished line is searched for the key's exact value.

## Decided

- 2026-12-23 *(proposed)*: What a model wrote is printed with the program's secret values removed,
  in the same way as the log: by `test-model` as it streams, by `resume`, by `write-email` (the
  email and the last rejected draft) and by `show-email`, through the one search in
  `src/logger/secrets.ts`. While text streams, an end that could be the start of a secret is held
  back until the next piece shows whether it is, so the person may see the last few characters of
  a piece a moment later.
- 2026-12-23 *(proposed)*: An OpenAI key shorter than 8 characters, the shortest value the log
  searches for, is refused at start-up with exit code 2 and without being repeated, so no key the
  program uses is ever silently left unsearched. A database password that short is accepted, since
  a local Postgres is often reached with one, such as the tool's own `raphie`, which is also its
  role's and database's name; only the whole address is searched for then.
- 2026-12-23: OPEN-19: the readable log shows basic metadata for each event. The complete
  record, every call and every response, is kept in Postgres under the run's key
  (`plans/09-database.md`, `plans/11-checkpointer.md`); the log is for a person watching,
  the database for pausing, resuming and evaluating.
- 2026-12-23: Secrets are kept out of the log by searching each finished line for the real
  values of the program's own secrets, with the search by field name kept as a second guard
  for secrets that are not ours. Matching on the values is certain where matching on names
  depends on the shape of the data.
- 2026-12-23: The command line gets `show-log`, which prints a log file through the reader (OPEN-8).
- 2026-12-23: The files live in `logs/` at the root of the clone, one per day, never rotated; git ignores the
  folder.
- 2026-12-23: The package is `pino`, writing structured fields as JSON lines, and the log module holds a
  reader that prints those lines in a form a person can read.
- 2026-12-23: Logs are durable files on disk, created when missing, with standard levels; each request, each
  attempt and each response is an event.

## Change log

- 2026-12-24: OPEN-21, open in the decision log, is now listed under Open in this plan.
- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/logger/` writes the dated log files with levels and every request, attempt and response, `show-log` renders them, and `tests/logger/` passes. OPEN-21, a secret that reaches the log in pieces or in another form, stays open. Items marked proposed in this plate were built as written and stand as built.
- 2026-12-23: `main` at `81dcb43` joined this line, in the merge commit that adds this entry.
  Main's `write-email` now ends with no email when the helper fails and prints that failure with
  its attempts; that print removes the secret values too, as the model's failure does (a test in
  `tests/cli/email-outcome.test.ts`, seen to fail with the values not passed).
- 2026-12-23: In the commit that adds this entry: a failed request's message and its attempts'
  lines are printed with the secret values removed; a key a service repeated in its error body
  was printed on standard error (reproduced with `test-model` and a stand-in answering 401).
- 2026-12-23: In the commit that adds this entry: `SecretValueStream` added; `test-model`'s live
  text, `resume`'s print of a saved hello answer, and the email and rejected draft `write-email`
  and `resume` print now remove the secret values, as `show-email` already did. Tests in
  `tests/logger/secrets.test.ts`, `tests/cli/test-model.test.ts`, `tests/cli/resume.test.ts` and
  `tests/cli/email-outcome.test.ts`.
- 2026-12-23: In the commit that adds this entry: a streamed piece's line holds its length, not its
  text, in keeping with OPEN-19 (the log holds basic metadata, the full record is in Postgres). The
  pieces of an answer are therefore no longer a way for a secret to reach the log split across
  lines (OPEN-21, updated); a secret in another form, such as base64, is still not caught.
- 2026-12-23: In the commit that adds this entry: a key shorter than 8 characters is refused
  (`SecretTooShortError`, exit 2); a database password that short is left out of the values
  searched for, and the whole address stays in. Tests in `tests/config/config.test.ts` and
  `tests/cli/test-model.test.ts`.
- 2026-12-23: In the commit that adds this entry: a logger's settings must carry the program's
  secret values; leaving them out no longer compiles, where before it built a logger that
  searched for nothing. Every command already passed them; the fallbacks to an empty list are gone.
- 2026-12-23: In the commit that adds this entry: the search by value finds every place each
  secret occurs before it replaces any, and covers overlapping places with one mark. Before,
  it replaced the values one at a time, so a password given before the address that holds it
  left the address's user name and host in clear, and of two overlapping values the second
  was left in part. Boundary tests for both guards are in `tests/logger/secrets.test.ts`.
- 2026-12-23: In the commit that adds this entry: the password in `DATABASE_URL`, and the whole
  address, are among the secret values removed from every line; the same removal now applies to
  the database's stored rows (`plans/09-database.md`).
- 2026-12-23: OPEN-19 resolved. Not built: `show-log` still prints every field, and the
  complete record in Postgres waits on plates 09 and 11.
What changed in this plate or in the build of it, newest first.

- 2026-12-23: A secret split across log lines, or written in another form, is not caught by the
  search by value built in `660890c`; logged as OPEN-21. The tests for both guards are in
  `tests/logger/logger.test.ts`, those for the refusals in `tests/config/config.test.ts`,
  `tests/cli/test-endpoint.test.ts` and `tests/cli/test-model.test.ts`, and they pass.
- 2026-12-23: Secrets by value built with the wider name list, the depth limit and the
  refusals above, after three reviews each found a shape of data the search by name missed.
- 2026-12-23: Built (`7211249`): an error, and an object that writes itself, are now searched for
  secrets too, where `e41042d` left them whole. An object that holds itself is marked and not
  followed for ever.
- 2026-12-23: Built (`e41042d`): a secret held in an instance of a class is hidden again, which `2535d9e`
  had stopped doing. Only an `Error` and a value with a `toJSON` method, such as a date, are left whole.
  The tests for both cases are in `tests/logger/logger.test.ts` and pass.
- 2026-12-23: Built (`2535d9e`): a date in a log line is written as its ISO time (OPEN-14 resolved). To
  hide secrets, only plain records and lists are now rebuilt; anything else is written as it is. The
  test is in `tests/alerts/alerter.test.ts` and passes.
- 2026-12-23: Built (`75902f9`): the logger, its daily file, the six levels, the explicit list of
  secret names, the message when the log cannot be written, and the reader. It has been wired into
  the requester since `f075c9e` and `show-log` since `868a1b8`. The listed tests exist in
  `tests/logger/logger.test.ts` and `tests/logger/render.test.ts` and pass, except two: the reader is
  tested a line at a time, with a request's events in order tested through `show-log`; and no test
  asks for a readable form per event name, because the names are already words. Two faults or
  departures are logged as OPEN-14 and OPEN-19.
- 2026-12-23: `show-log` is decided, no longer proposed (OPEN-8).
- 2026-12-23: From a consistency review: `Idempotency-Key` is written whole and the replaced names are an explicit list; the logger gives the path of its file; the folder and least level are named settings; the log says which limit ended an attempt; `show-log` marked as proposed.
- 2026-12-23: Place and division of the files ruled: `logs/` in the clone, one file per day. `logs/` is in `.gitignore`. Tests are written with `vitest`.
- 2026-12-23: Language set to TypeScript; test files renamed to `.ts`.
- 2026-12-23: Package ruled (`pino`); added the reader that prints log lines in readable form, the `show-log` command and their tests.
- 2026-12-23: Plate written.
