# Request log

[← Architecture index](README.md)

## Purpose

`src/logger/` keeps a durable record of what the tool did: one line of JSON per event, in a file
that outlives the run. It also turns those lines into text a person can read.

## Public interface

| Name | File | What it does |
|---|---|---|
| `createLogger(settings)` | `src/logger/logger.ts` | Answers with a `Logger`: one function per level (`trace`, `debug`, `info`, `warn`, `error`, `fatal`), each taking an event name and its fields; `filePath`, the full path of the file; and `runId`, the id on every line of this run. |
| `todaysLogFile(settings)` | `src/logger/logger.ts` | The full path of the file a logger with these settings writes to today. |
| `renderLogLine(rawLine)` | `src/logger/render.ts` | One JSON line as readable text. |
| `withSecretsHidden(value)` | `src/logger/secrets.ts` | A copy of the value in which every field named as a secret has its value replaced by its length. |
| `withSecretValuesRemoved(text, secretValues)` | `src/logger/secrets.ts` | The text, a log line or text to be printed, with each of the given values replaced by a mark of its length. |
| `SecretValueStream(secretValues, passOn)` | `src/logger/secrets.ts` | Text arriving in pieces, such as a streamed answer, passed on with the values removed. `write(piece)` passes on at once all that cannot be the start of a secret and holds back an end that could be; `end()` passes on what is held. |
| `SHORTEST_SECRET`, `DEEPEST_SEARCHED` | `src/logger/secrets.ts` | The shortest value searched for (8 characters) and the deepest nesting searched by name (100 objects). |

## How it works

**The file.** `<folder>/<YYYY-MM-DD>.log`. The day is UTC, as the times in the lines are. A run
that crosses midnight keeps the file it started with. The folder and the file are created when the
first event is written. Later runs append. Nothing deletes or rotates a file.

**A line** holds the time, the level, the event's name, the run's id and the fields it was given.
The event names come from the shared list in [events.md](events.md).

**Written through.** Each line is on disk before the call returns, so a run that is interrupted
still leaves everything up to that point.

**Secrets** are kept out in two ways, both in `src/logger/secrets.ts`.

- *By value.* The settings carry the values of the program's own secrets (`secretValues`, worked out
  by [configuration](config.md); today the OpenAI key, and `DATABASE_URL` with its password). Each finished line is searched for them just
  before it is written, and each one found becomes `[hidden, <n> characters]`. It does not matter
  what carried the value: a header, an error's text or an answer that repeats it. Each value is
  looked for as it is and as JSON writes it (a quote as `\"`). Every place any of them occurs is
  found first; places that overlap, or one secret inside another such as the password inside the
  database's address, are covered by one mark as long as the stretch they cover, so removing
  one can never leave part of another in place, whatever order the values are given in.
- *By name.* A secret that is not ours cannot be known in advance, so the value of any field named
  `authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `api-key` or
  `openai_api_key`, however it is capitalised, is replaced in the same way. Lists and objects of
  any class are searched. An object with a `toJSON` method, such as a date, is searched as what it
  writes itself as. An error is searched with its name, message and stack kept.

A new secret of the program's own is added to `SECRET_VARIABLES` in `src/config/config.ts`.
`Idempotency-Key` is not a secret and is written whole.

**Values that cannot be written as they are** cost only themselves, never their line. An object that
holds itself is written as `[Circular]`, anything nested more than 100 deep as `[Too deep]`, and a
value that raises an error when it is read as `[Unreadable: <the error's name>]`.

**What the hiding does not catch**

- A secret of the program's own that is shorter than eight characters is not searched for, because it
  could be an ordinary word. [Configuration](config.md) refuses an OpenAI key that short at start-up,
  so this applies only to a short database password, which is accepted; the whole database address
  is still searched for.
- A secret split across separate lines is not recognised (OPEN-21 in `plans/90-open-questions.md`).
  The pieces of a model's answer are no longer such lines: each is logged by its length only, and
  the whole answer, or the text of one that broke off, is in its attempt's line.
- A secret written in another form, such as base64, is not recognised (OPEN-21).
- A URL is written with its query, so a token in it that is not one of the program's own secrets is
  logged.

A `Map`, a `Set` and a `Headers` object are written as `{}`: what they hold is not leaked, but it is
not recorded either.

**A log that cannot be written** does not stop the work. The first failure is reported on standard
error, and later ones are dropped.

**The readable form.** The time (UTC), the level, the event and the first eight characters of the
request's id on one line, then every remaining field, indented, with objects as indented JSON. The
run's id is left out. A line that is not a log event is shown as it is, after
`?? not a log line: `.

## Uses

- `pino`, which writes the lines. No other module imports it.
- [Configuration](config.md): the `LogSettings` type and the `LogLevel` enum.
- [Events](events.md): the event names.

## Used by

- [The requester](requester.md) records every request, attempt, retry and result.
- [Alerts](alerts.md) records each alert, and each one that could not be delivered.
- [The command line](cli.md): `test-endpoint`, `test-model`, `write-email` and `resume` create a
  logger, and `show-log` reads a file through `renderLogLine`.
- [The helper stand-in](helper-stand-in.md) creates a logger for the helper mock's model calls.
- [Model requests](model.md): `src/model/handler-from-settings.ts` takes the `Logger` type.
- [The smoke suite](evals.md) creates a logger for its runs.
- [The database](database.md) hides secrets in what it stores, by name and by value, with both
  functions in `src/logger/secrets.ts`.
- [Configuration](config.md) refuses a key shorter than `SHORTEST_SECRET`.
- [The command line](cli.md) prints every text a model wrote through `withSecretValuesRemoved`, and
  `test-model`'s streamed text through `SecretValueStream`.
- [The helper mock](helper-mock.md) hides secrets in the 503 bodies it sends, with both functions
  in `src/logger/secrets.ts`.

## Configuration and data

`LOG_DIRECTORY` (default `logs`, in the folder the program is started from) and `LOG_LEVEL`
(default `debug`: `trace` events are left out). The values to hide come from
`OPENAI_API_KEY`. Git ignores `logs/`. The same folder holds the
tally of model calls, `model-calls-<YYYY-MM-DD>.log`, which [model requests](model.md) writes
itself and `show-log` does not read as log events, and `database.log`, where the tool's own Postgres
prints ([database.md](database.md)).

The tests are in `tests/logger/`.
