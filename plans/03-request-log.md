# 03 — Request log (DRAFT)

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

**Secrets.** The value of an `Authorization` header, and of any header or field whose name marks
it as a key or token, is replaced before the line is written, by its length
(`AGENTS.md`, rule 8). The helper needs no secret; this matters from the first OpenAI call. `Idempotency-Key` is not a
secret and is written whole: the record must show that attempts shared one key. The names that
are replaced are an explicit list at the top of the module *(proposed)*: `Authorization` and
`OPENAI_API_KEY`, with any added by a later service.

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

Nothing.

## Decided

- 2026-12-23: The command line gets `show-log`, which prints a log file through the reader (OPEN-8).
- 2026-12-23: The files live in `logs/` at the root of the clone, one per day, never rotated; git ignores the
  folder.
- 2026-12-23: The package is `pino`, writing structured fields as JSON lines, and the log module holds a
  reader that prints those lines in a form a person can read.
- 2026-12-23: Logs are durable files on disk, created when missing, with standard levels; each request, each
  attempt and each response is an event.

## Change log

What changed in this plate or in the build of it, newest first. Nothing built yet.

- 2026-12-23: `show-log` is decided, no longer proposed (OPEN-8).
- 2026-12-23: From a consistency review: `Idempotency-Key` is written whole and the replaced names are an explicit list; the logger gives the path of its file; the folder and least level are named settings; the log says which limit ended an attempt; `show-log` marked as proposed.
- 2026-12-23: Place and division of the files ruled: `logs/` in the clone, one file per day. `logs/` is in `.gitignore`. Tests are written with `vitest`.
- 2026-12-23: Language set to TypeScript; test files renamed to `.ts`.
- 2026-12-23: Package ruled (`pino`); added the reader that prints log lines in readable form, the `show-log` command and their tests.
- 2026-12-23: Plate written.
