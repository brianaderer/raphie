# Database

[← Architecture index](README.md)

## Purpose

`src/database/` is the tool's Postgres: what the program itself reads back about a run of the
model pipeline. It brings the database up, keeps its tables up to date, and records each run and
every response an outside service gave it (`plans/09-database.md`). The request log stays the
full account for a person to read; the database is for the program.

## Public interface

| Name | File | What it does |
|---|---|---|
| `openDatabase(settings, logDirectory)` | `src/database/open-database.ts` | The start-up hook. Brings the tool's own Postgres up, or reaches the one `DATABASE_URL` names, applies the migrations not yet applied, and returns the `Database` with a `close()` that also stops the server if this process started it. |
| `Database` | `src/database/database.ts` | One pool of connections. `Database.connect(url)` proves the connection with one query; `close()` resolves once every connection has closed. `pool` is handed to a package that needs a `pg` pool of its own. |
| `RunRecorder` | `src/database/recorder.ts` | Made with the database and the program's secret values (`log.secretValues`). `startRun({ runKey, graph, input })`, `restartRun(runKey)`, `finishRun(runKey)`, `failRun(runKey, failure)`, `runOf(runKey)`, `storeResponse(response)`, `responsesOf(runKey)`. `startRun` raises `RunKeyTakenError` for a key a run already has, writing nothing. |
| `bringUpEmbeddedDatabase(options)` | `src/database/embedded-postgres.ts` | Starts the Postgres the `embedded-postgres` package installed, in a folder and on a port, or finds it already running there. |
| `applyMigrations(database, folder?)`, `MIGRATIONS_FOLDER` | `src/database/migrations.ts` | Applies the SQL files in `migrations/` that are not yet applied. |
| `pipelineRuns`, `apiResponses`, `emails` | `src/database/schema.ts` | The data model, declared once with `drizzle-orm`. |
| `DatabaseStartError`, `DatabaseUnreachableError`, `MigrationFailedError` | as above | The three ways the start-up hook fails. Each message says what happened and what to do. |
| `recordedPrompts(database)` | `src/database/recorded-prompts.ts` | Every run's prompt, newest first: its key, the graph that ran it, when it was asked (the run's start), its state (`unfinished`, `succeeded`, `failed`) and its input as recorded. Reads only. |
| `resultOf(database, runKey)` | `src/database/recorded-prompts.ts` | The run's prompt and what became of it: the last email it wrote, with the brief's answers it was written from, or `no email`, `failed` with the reason, or `unfinished`. `RunNotFoundError` for a key no run has. Reads only. |
| `RunNotFoundError`, `UnknownRunError`, `RunKeyTakenError` | `src/database/recorder.ts` | No run under that key; a response offered for a run that was never started; a new run given a key a run already has. |

## How it works

**Which Postgres.** With `DATABASE_URL` unset, the tool runs its own: the binaries that
`npm ci` installs with `embedded-postgres`, keeping data in `data/postgres` (git ignores
`data/`) and listening on `127.0.0.1:54329` only. With `DATABASE_URL` set, the tool starts
nothing and connects there. The tool's own Postgres is a stand-in for a managed one in
production.

**Bringing it up.** The server is a child of the process that starts it, and the package stops
it when that process exits, so it is brought up inside the process that uses it, never by a
script that exits first. The first start creates the folder (`initdb`) and a database named
`raphie`. If Postgres's lock file in the folder names a process that is alive, the server is
already running, and it is used and left running: only the process that started it stops it.
If starting fails because another process started it a moment earlier, that one is used.
Everything Postgres prints is appended to `logs/database.log`. A failure to start raises
`DatabaseStartError` with Postgres's own words, the log's path, and the settings to check. A
server not ready within 60 seconds is stopped and raises `DatabaseNotReadyError`. The package
spawns its process only after steps of its own, which on a busy machine can come after the wait
has run out; stopping therefore first waits until the process exists or the start has failed,
and then stops it, so a late start never leaves a server running.

**Migrations.** `drizzle-kit` writes them: after a change to `src/database/schema.ts`,
`npm run database:migration` compares the declaration with the last migration and writes the
difference as a new numbered file in `migrations/`. A migration is never edited once applied,
and the three released on `main` (`0000` to `0002_emails_without_a_subject.sql`) are kept byte
for byte; `0003_emails_without_a_sender.sql` drops `sender_name`, and `0004` adds `graph`, with
one statement written by hand after drizzle-kit's to name the runs recorded before it.
At start-up each migration not yet applied is handed to drizzle on its own, so each runs in a
transaction of its own and is recorded in drizzle's table, `drizzle.__drizzle_migrations`. One
that fails is rolled back, those before it stay, nothing after it runs, and the error names it.
(drizzle's own `migrate` would run them all in one transaction and not say which failed.)

**The tables.**
- `pipeline_runs`: one row per run, keyed by `run_key`, with `graph` (the name of the graph that
  made it, `hello` or `email`; for the runs from before the column, migration
  `migrations/0004_runs_name_their_graph.sql` writes `email` where the run's input names a
  company, as only the email graph's does, and `hello` otherwise),
  `status` (started, succeeded, failed), `input`, `started_at`, `finished_at` (UTC to the
  millisecond, from the program's clock, like every other time the tool stores), `failure`.
  Starting a run under a key already recorded is refused (`RunKeyTakenError`, from Postgres's
  unique violation on the key), so a run is never overwritten. A resume marks the row started
  again (`restartRun`) and keeps its first input and its first start.
- `api_responses`: one row per attempt on an outside service: the run, the step, the service,
  the request's idempotency key, the attempt's number, the request and the response whole,
  the status, the outcome, the duration, and `sent_at` and `answered_at`: UTC to the
  millisecond, taken when the attempt was sent and when it was answered or given up on, not when
  the row was written. Unique on (request key, attempt), so storing the same attempt twice leaves
  one row. A response for a run never started is refused.
- `emails`: one row per email the tool writes: the brief's four answers (the recipient's name,
  the company's name, its description and the tone), the helper's hints and whether they were
  used, the body, its word count, the provider and model. No sender, since every email is from
  Raphie, and no subject, since the brief's emails are a body only. The table exists; nothing
  writes to it yet.
- The checkpointer's tables (`checkpoints`, `checkpoint_blobs`, `checkpoint_writes`,
  `checkpoint_migrations`) are in the same database, but made and kept by LangGraph's own
  package, not by these migrations ([agent.md](agent.md)).

Secrets are kept out of the recorder's rows by the same two guards as the request log
(`src/logger/secrets.ts`): a field named as a secret is stored as its length, and each of the
program's own secret values (the OpenAI key, `DATABASE_URL` and its password) is removed wherever it
appears in a run's input, its failure text, and each request and response. So a key that a service
repeats in an error text is stored as `[hidden, <n> characters]`. The checkpointer's tables are not
covered, a known limit accepted by the owner (OPEN-27, resolved, in `plans/90-open-questions.md`):
LangGraph writes them itself, and its serializer is left as it is, so a checkpoint stays exactly
what was sent. A secret reaches them only if a person types it into a prompt or a faulty service
echoes it, since the model is never given the key.

**Closing.** `pg`'s pool says it has ended before its connections have closed. `close()` waits
for each one, because a server stopped straight after would cut off a connection still closing.
In the same way, the package says its server has stopped when the process exits, which Node can
report before the last of the server's output has been read; stopping also waits for the output
to close, so no line reaches the log after the caller has moved on.

## Uses

- `drizzle-orm` and `pg`, imported only here; `embedded-postgres`, loaded only when the tool's
  own Postgres is started, so a machine without its binaries gets this module's error and not a
  crash on import.
- `drizzle-kit`, as a command, to write migrations.
- [The logger](logger.md)'s secret hiding, and types from [configuration](config.md).

## Used by

- [The command line](cli.md): `src/cli.ts` opens the database for a command that asks for it;
  `src/cli/hello-run.ts` and `src/cli/email-run.ts` make the `RunRecorder` they hand to the agent;
  `src/cli/list-checkpoints.ts` and `src/cli/resume.ts` read a run with `runOf`, to name a key no
  run has and to learn its graph; `src/cli/command.ts` counts `RunNotFoundError` and
  `RunKeyTakenError` as the person's to fix.
- [The command line](cli.md): `src/cli/show-email.ts` reads `recordedPrompts` and `resultOf`.
- [The agent](agent.md): `src/agent/checkpointed-run.ts` records a new run, `src/agent/resume.ts`
  confirms and restarts one, and `src/agent/call-record.ts` stores each attempt.
- `tests/support/database-cluster.ts`: the tests' one Postgres, started before the tests run.

## Configuration and data

| Setting | Unset | What it does |
|---|---|---|
| `DATABASE_URL` | the tool's own Postgres | A Postgres run elsewhere. When set, the tool starts none. |
| `DATABASE_DIRECTORY` | `data/postgres` | Where the tool's own Postgres keeps its data |
| `DATABASE_PORT` | `54329` | The port it listens on, on `127.0.0.1` |

The data stays from one run to the next and the tool never deletes it. The name and password
in the tool's own Postgres's address are `raphie` and `raphie`: it accepts connections from
this machine only.
