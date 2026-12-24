# Database

[← Architecture index](README.md)

## Purpose

`src/database/` is the tool's Postgres: what the program itself reads back about a run of the
model pipeline. It brings the database up, keeps its tables up to date, and records each run and
the responses outside services gave it (`plans/09-database.md`). Two graphs make runs,
`test-model`'s hello graph and the email graph, and each stores its model calls; the email graph
stores its calls to the helper and its alignment score's embeddings request too. The helper
mock's model calls (OPEN-43) are in the request log alone. The request log stays the
full account for a person to read; the database is for the program.

## Public interface

| Name | File | What it does |
|---|---|---|
| `openDatabase(settings, logDirectory)` | `src/database/open-database.ts` | The start-up hook. Brings the tool's own Postgres up, or reaches the one `DATABASE_URL` names, applies the migrations not yet applied, and returns the `Database` with a `close()` that also stops the server if this process started it. |
| `Database` | `src/database/database.ts` | One pool of connections. `Database.connect(url, onConnectionLost)` proves the connection with one query, and calls the listener (`ConnectionLostListener`) with the error when a connection is lost while unused; `close()` resolves once every connection has closed. `pool` is handed to a package that needs a `pg` pool of its own. |
| `RunRecorder` | `src/database/recorder.ts` | Made with the database and the program's secret values (`log.secretValues`). `startRun({ runKey, graph, input })`, `restartRun(runKey)`, `finishRun(runKey)`, `failRun(runKey, failure)`, `runOf(runKey)`, `storeResponse(response)`, `responsesOf(runKey)`, `storeEmail(email)`. `startRun` raises `RunKeyTakenError` for a key a run already has, writing nothing. |
| `storeEmail(email: ProducedEmail): Promise<void>`, `ProducedEmail` | `src/database/recorder.ts` | A method of `RunRecorder`, and the one writer of the `emails` table: stores one email a run produced as one new row. `ProducedEmail` is a plain value of the database's own, not the graph's state: the run's key, the recipient's name, the company's name, the tone (`direct` or `warm`), the company's description, `hints` (the helper's whole answer), `hintsUsed` (false only when the model was given none of the hints), `hintsConfidence` (the answer's confidence, absent when it carried none), the body as the person was shown it, the provider and the model. The word count is counted here from the body as stored. Never updates: storing again adds a row. Raises `UnknownRunError` for a run never started. |
| `bringUpEmbeddedDatabase(options)` | `src/database/embedded-postgres.ts` | Starts the Postgres the `embedded-postgres` package installed, in a folder and on a port, or finds it already running there. |
| `applyMigrations(database, folder?)`, `MIGRATIONS_FOLDER` | `src/database/migrations.ts` | Applies the SQL files in `migrations/` that are not yet applied. |
| `pipelineRuns`, `apiResponses`, `emails` | `src/database/schema.ts` | The data model, declared once with `drizzle-orm`. |
| `DatabaseStartUpError` | `src/database/start-up-error.ts` | The kind of every error below, by which the command line knows to print the message and end with exit code 1. |
| `DatabaseStartError`, `DatabaseNotReadyError` | `src/database/embedded-postgres.ts` | The tool's own Postgres did not start, or its database could not be made and it was stopped; or it started, was not accepting connections within 60 seconds, and was stopped. |
| `DatabaseUnreachableError` | `src/database/database.ts` | Nothing usable answered at the address. The message leaves out the name and password in it. |
| `MigrationFailedError` | `src/database/migrations.ts` | A migration failed; the message names it. |
| `recordedPrompts(database)` | `src/database/recorded-prompts.ts` | Every run's prompt, newest first: its key, the graph that ran it, when it was asked (the run's start), its state (`unfinished`, `succeeded`, `failed`) and its input as recorded. Reads only. |
| `resultOf(database, runKey)` | `src/database/recorded-prompts.ts` | The run's prompt and what became of it: the last email it wrote, with the brief's answers it was written from, or `no email`, `failed` with the reason, or `unfinished`. `RunNotFoundError` for a key no run has. Reads only. |
| `RunNotFoundError`, `UnknownRunError`, `RunKeyTakenError` | `src/database/recorder.ts` | No run under that key, when one is read, finished or failed; a response or an email offered for a run that was never started; a new run given a key a run already has. |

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
The `embedded-postgres` package stops the server when the process is interrupted, is asked to
terminate, or ends normally, and on no other ending: a process killed outright, one whose
terminal is closed, and one ended by `process.exit` or an uncaught error all leave it running.
The check for a running server reads only this folder's lock file, so a server left by another
clone or worktree on the same port is not found, and the start fails on the port (OPEN-53).
If starting fails because another process started it a moment earlier, that one is used.
Everything Postgres prints is appended to `logs/database.log`. A failure to start raises
`DatabaseStartError` with Postgres's own words, the log's path, and the settings to check. A
server not ready within 60 seconds is stopped and raises `DatabaseNotReadyError`. A server that
started but could not be given its database is stopped too, and raises `DatabaseStartError`; if
that stop fails as well, both failures are raised together, the start failure first
([failures.md](failures.md)). The package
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
  one row. A response for a run never started is refused. An email run's alignment score adds
  one row per attempt of its embeddings request, under the step `alignment`; its answer holds
  four vectors whole, about 118 KB of JSON at the default model's 1,536 numbers each.
- `emails`: one row per email the tool writes: the brief's four answers (the recipient's name,
  the company's name, its description and the tone), the helper's hints and whether they were
  used, the body, its word count, the provider and model. No sender, since every email is from
  Raphie, and no subject, since the brief's emails are a body only. `RunRecorder.storeEmail`
  writes a row and nothing updates one, so a run resumed or run again adds another, and the
  viewer reads the one written last. `hints` is the helper's whole answer, whatever part of it
  the model was given; `hints_used` is false only when the model was given none of it; a helper
  that answered without a confidence leaves `hints_confidence` null. No email is written without
  the helper's answer, so the writer always fills `hints`. `word_count` is the number of words in the body
  as stored, a word being whatever stands between spaces, as the guards count one (`wordsOf` in
  `src/text/words.ts`). `created_at` is the database's clock at the insert. The email
  graph's last step, `store`, is what calls `storeEmail` ([agent.md](agent.md)): one row for each
  email a run's steps produce, written before the run is marked succeeded, and none for a run
  that fails or for a finished run resumed, which runs no step.
- The checkpointer's tables (`checkpoints`, `checkpoint_blobs`, `checkpoint_writes`,
  `checkpoint_migrations`) are in the same database, but made and kept by LangGraph's own
  package, not by these migrations ([agent.md](agent.md)).

**Secrets.** A stored request holds no key, because the provider leaves the key out of what it says it
sent. A service can still repeat the key in the text of an error, and a person can paste it into a
prompt, so the recorder applies the request log's two guards (`src/logger/secrets.ts`) to a run's
`input` and to each request and response: the value of any field named as a secret is replaced by its
length, and so is each of the program's secret values (the OpenAI key, `DATABASE_URL` and its
password) wherever it appears. A run's `failure` is plain
text, so only the second applies to it. An email's hints get both guards, and its body, the
company's description and the two names, being plain text, get the second: a body that held a
secret value is stored without it, and so differs from what was printed. What the search by value misses in the log it misses here too:
a secret shorter than eight characters, or one written in another form ([logger.md](logger.md)). The checkpointer's tables are not
covered, a known limit accepted by the owner (OPEN-27 in `plans/90-open-questions.md`): LangGraph
writes them itself, and its serializer is left as it is, so a checkpoint stays exactly what was
sent. A secret reaches them only if a person types it into a prompt or a faulty service echoes it,
since the model is never given the key.

**A connection lost while unused.** The server can end a connection that is waiting in the pool, for
instance when it is stopped. The pool drops that connection and tells the listener given to
`Database.connect`; with no listener it would raise an error nothing catches, and the program would
die mid-run. `openDatabase` gives one that prints the loss on standard error. The next query opens a
new connection, which works only if a server is still there. When two runs share the tool's own
Postgres and the one that started it ends first, there is none, and the other run's later queries
fail (OPEN-44 in `plans/90-open-questions.md`).

**Unused connections are kept.** `pg`'s pool would close a connection unused for 10 seconds, and
a program that forgot to close its database would then end, about 10 seconds late, with nothing
to show the mistake. The pool is told to keep them (`idleTimeoutMillis: 0`), so such a program
never ends and the test that runs it reaches its limit. The cost is that a connection opened
during a busy moment stays open, at most the pool's ten, until `close()`.

**Closing.** `pg`'s pool says it has ended before its connections have closed. `close()` waits
for each one, because a server stopped straight after would cut off a connection still closing.
In the same way, the package says its server has stopped when the process exits, which Node can
report before the last of the server's output has been read; stopping also waits for the output
to close, so no line reaches the log after the caller has moved on.

**Stopping a server that is still starting.** When the server is not ready within the wait, it is
stopped while its start is still under way. The package creates the Postgres process a moment after
it is told to start, and a stop asked for before then does nothing: the process would appear
afterwards and run on. So stopping first waits, with no limit of its own, until the process exists
or the start has failed.

## Uses

- `drizzle-orm` and `pg`, imported only here; `embedded-postgres`, loaded only when the tool's
  own Postgres is started, so a machine without its binaries gets this module's error and not a
  crash on import.
- `drizzle-kit`, as a command, to write migrations.
- [The logger](logger.md)'s hiding of secrets, by field name and by value (`withSecretsHidden` and
  `withSecretValuesRemoved`), and types from [configuration](config.md).
- [Text](text.md): `wordsOf` (`src/text/words.ts`), so an email's word count is counted as the
  guards count words.
- [Failures](failures.md): `keepingTheFirstFailure`, in `src/database/embedded-postgres.ts`.

## Used by

- [The command line](cli.md): `src/cli.ts` opens the database for a command that asks for it;
  `src/cli/hello-run.ts`, `src/cli/email-run.ts` and the smoke suite make the `RunRecorder` they
  hand to the agent, with the secret values from the settings; `src/cli/list-checkpoints.ts` and
  `src/cli/resume.ts` read a run with `runOf`, to name a key no run has and to learn its graph;
  `src/cli/command.ts` counts `RunNotFoundError` and `RunKeyTakenError` as the person's to fix.
- [The command line](cli.md): `src/cli/show-email.ts` reads `recordedPrompts` and `resultOf`.
- [The agent](agent.md): `src/agent/checkpointed-run.ts` records a new run, for the hello and the
  email graph, and `src/agent/resume.ts` confirms and restarts one; both end through the same
  function, which raises a failure to mark a run failed together with the run's own error
  ([failures.md](failures.md)). `src/agent/call-record.ts` stores each attempt, and
  `src/agent/checkpointer.ts` uses the pool.
- [The smoke suite](evals.md) opens the database, records its runs and reads their responses back.
- [The agent](agent.md): the email graph's `store` step, in `src/agent/email-steps.ts`, calls
  `RunRecorder.storeEmail` with the email that passed.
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
