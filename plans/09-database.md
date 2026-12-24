# 09 — Database

[← Index](00-index.md) · [04 Groundwork](04-groundwork.md) · [10 Agent](10-agent.md) · [11 Checkpointer](11-checkpointer.md) · [Open questions](90-open-questions.md)

## Goal

A Postgres database that the tool owns and starts with itself. It holds three things:

- every response from an outside service (the helper, the model), stored under a key, so a
  response can be found again and a repeat of the same request can be recognised;
- the record of each run of the model pipeline: that it started, with what, and how it ended;
- the pipeline's checkpoints (`plans/11-checkpointer.md`).

The request log (`plans/03-request-log.md`) stays as it is: the log is the full account of
what went over the wire, read by a person; the database is what the program itself reads back.

## Flow

```mermaid
flowchart TD
  S[the process that needs the database starts: the tests' set-up for npm test and npm run dev; the program for npm run cli and npm start] --> K{DATABASE_URL set?}
  K -- yes --> C[connect to it]
  C -- nothing answers --> F0[stop: say where it looked and that it is not reachable, exit 1]
  K -- no --> L{the tool's own Postgres already running in its folder?}
  L -- yes --> C2[use it, and leave it running]
  L -- no --> U[bring the database up]
  U -- cannot start --> F1[stop: say what Postgres said, where its log is, and what to check, exit 1]
  U --> W{accepting connections within the wait?}
  W -- no --> F2[stop it: say it did not come up, and where its own log is, exit 1]
  W -- yes --> M[apply migrations not yet applied, in order]
  C --> M
  C2 --> M
  M -- one fails --> F3[stop: name the migration and the error; nothing later is applied, exit 1]
  M --> R[the program runs]
  R --> P[pipeline run starts: one row, keyed by the run's key]
  P --> A[each outside response is stored under the run's key and the step]
  A -- the database is unreachable mid-run --> F4[the run fails and says so: a run with no record cannot be resumed or evaluated]
  A --> E[run ends: the row is marked succeeded or failed]
```

## Data model

*(Proposed; the tables follow from the three things the database holds.)*

**`pipeline_runs`**: one row per run. `run_key` (primary key, the idempotency key of
`plans/11-checkpointer.md`), `graph` (the name of the graph that ran it, `hello` or `email`;
`plans/11-checkpointer.md`), `status` (an enum: started, succeeded, failed), `input` (what the
run was asked, as JSON), `started_at`, `finished_at`, `failure` (text, when it failed).

**`api_responses`**: one row per attempt on an outside service. `id`, `run_key` (references
`pipeline_runs`), `step` (which part of the pipeline made the call), `service` (helper, or the
provider and model), `request_key` (the idempotency key that request carried), `attempt`,
`request` (JSON, exactly as sent), `status`, `response` (JSON, whole), `outcome`,
`duration_ms`, `sent_at` and `answered_at` (UTC to the millisecond, taken when each happened;
`plans/11-checkpointer.md`).
Unique on (`request_key`, `attempt`), so writing the same attempt twice changes nothing.

**`emails`**: one row per email the tool produced, written by the first migration with the
other tables. `id`, `run_key` (references `pipeline_runs`; one run may produce more than one
email if it is resumed or re-run), `recipient_name`, `company_name`, `tone` (an
enum: direct, warm), `company_description` (what the person typed), `hints` (the helper's
answer as it was used, JSON), `hints_used` (whether the
hints shaped the email, and the confidence that decided it), `body`, `word_count`,
`provider`, `model`, `created_at`. *(The columns are proposed; they follow from the four
answers the brief asks a person for (the recipient's name, the company's name, a description
and a tone), the helper's hints and the email itself.)* As built, `hints_used` is two columns:
`hints_used` (true or false) and `hints_confidence` (the helper's confidence that decided it, or
null when the helper's answer carried no confidence), so each holds one kind of value. No email
is written when the helper failed (decided 2026-12-23, below), so a row always has the helper's
answer in `hints`; the column still allows null in the database, and no migration tightens it.
*(Superseded: `hints` is null when the helper gave none, and `hints_confidence` is null when
there were no hints.)* A run whose helper failed leaves its row in `pipeline_runs` as failed,
with why, and its attempts in `api_responses` under the step `hints`. An email is
never updated: a new attempt at the same run is a new row.

As built, the row is written by the email graph's last step, `store` (`plans/10-agent.md`),
through the one writer, `RunRecorder.storeEmail` in `src/database/recorder.ts`: one row for each
email that a run's steps produce, written before the run is marked succeeded, so a row that
cannot be stored fails the run. A run that ends failed writes none. A finished run that is
resumed answers from what it saved, runs no step and writes none; a run resumed from an earlier
checkpoint runs the steps after it again and writes another row. `hints` holds the helper's whole
answer *(proposed)*, whatever part of it the confidence let the model see; `hints_used` is false
only when the model was given none of it; `hints_confidence` is the answer's confidence.
`word_count` counts the words of the stored body, the greeting and the sign-off included, a word
being whatever stands between spaces. `provider` and `model` are those that wrote the draft that
passed. Every secret value the program holds is removed from the row's text before it is stored
*(proposed)*, as from every other row, so a body that carried one is stored without it.

**Checkpoint tables**: created and owned by the checkpointer's package, in the same database.

Nothing is deleted or updated in place except a run's status and finish time
(`AGENTS.md`, rule 8). Secrets never reach a row: the same hiding the request log applies
(`src/logger/secrets.ts`) is applied before a request is stored.

## Edge contracts

**Connection**: `DATABASE_URL`, read by the configuration module. Its default points at the
database the start-up script brings up, so a fresh clone needs to set nothing.

**The data model and the migration manager** are `drizzle-orm` and `drizzle-kit`.
- The tables are declared once, in TypeScript, in `src/database/schema.ts`. Queries are written
  against that declaration and are type-checked: a column that does not exist, or a value of
  the wrong type, does not compile.
- `drizzle-kit` is the migration manager. It compares the declaration with the last migration
  and writes the difference as a numbered SQL file in `migrations/`, which is read and
  committed like any other code. It applies the files not yet applied, in order, each once,
  and records them in a table of its own.
- A migration is never edited after it has been applied anywhere; a change is a new file.
- It runs on the `pg` driver, the one the checkpointer's package also uses, so there is one
  pool of connections.
- The checkpointer's tables are the exception: its package creates and upgrades them itself
  (`plans/11-checkpointer.md`), so they are not in `schema.ts` or `migrations/`.

Both packages are imported only inside `src/database/`.

**The start-up hook**: `openDatabase` (`src/database/open-database.ts`) brings the database
up, waits for it, and applies migrations. The database itself is run by the `embedded-postgres` package: `npm install` fetches real Postgres
binaries, and the tool starts them on start-up and stops them on exit, with its data in a
folder inside the project that git ignores (`data/postgres`, port `54329`, on `127.0.0.1` only).
As built, the hook runs inside the process that uses the database, not as a script run before
it: the package stops the server when the process that started it exits, so a script run
first and then exiting would stop it again. For `npm test` and `npm run dev` the tests' global
set-up (`tests/support/database-cluster.ts`) brings up a Postgres of their own in a temporary
folder; for `npm run cli` and `npm start` the program opens the database before a command that
uses it. If the tool's own Postgres is already running in its folder (another run of the tool
started it), it is used and left for that run to stop. `DATABASE_URL` set means a Postgres run
elsewhere: the tool starts nothing and only connects. Two settings are added for the tool's own:
`DATABASE_DIRECTORY` and `DATABASE_PORT`. This is a stand-in for now and not how it would
run in production, where the tool would be given the address of a managed Postgres; the
`README.md` says so. Docker is not used: the tool is not production-ready, and a container
makes it harder to get data in and out.

**Recorder** (`src/database/`): `startRun`, `finishRun`, `storeResponse`, `responsesOf(runKey)`.
As built it also has `failRun(runKey, failure)`, so ending a run is two functions and not one
with a flag, and `runOf(runKey)`. Each migration is applied in a transaction of its own, so the
one that fails is the one named and rolled back.
The requester's events (`src/events/events.ts`) are what it listens to *(proposed)*: an
attempt that is answered or fails becomes a row, so nothing in the requester changes.
As built it is not fed by the events, which carry only a summary of each attempt and not the
whole request and response. The model request handler hands its caller each finished call,
with exactly what was sent and every attempt whole, before it answers or fails; the caller
stores one row per attempt. The requester changed in one way: each attempt's record now
carries the marks it went out with and its two times. A call to the helper is not stored yet:
no pipeline run calls it.

## Tests

Written first, against a real Postgres (`AGENTS.md`, rule 3: no fake stands in for the
backend), each in a schema of its own so they do not meet:

- `tests/database/migrations.test.ts`: a fresh database ends with every table; applying
  twice changes nothing; the `emails` table is among them; a failing migration stops the rest and is named; the declaration in
  `src/database/schema.ts` and the migration files agree, so no change to the model is left
  without its migration.
- `tests/database/recorder.test.ts`: a started run is read back as started; finishing marks
  it; a stored response is read back whole under its run; storing the same attempt twice
  leaves one row; a key in a request's headers is stored as its length, not its value; a
  response for an unknown run is refused. As built, also: the program's own secret is not stored
  in a run's input, its failure, a request or an answer; a run never started cannot be finished or
  failed.
- `tests/groundwork/start-database.test.ts`: with the database down, the script brings it up
  and exits 0; with it already up, it exits 0 quickly; when it cannot be started, it exits 1
  and says what to do. As built, these are tests of the bring-up itself, since there is no
  separate script: from nothing it starts and answers; already up, it is used and not stopped
  ("quickly" is not tested, as a test must not hang on the machine's speed); its data stays
  between starts; a folder that cannot be made, and a port that is taken, each give Postgres's
  own words, the log's path and the setting to check; not ready within the wait, it is stopped
  and says so.
- `tests/database/open-database.test.ts`: the hook connects to `DATABASE_URL` and migrates
  it; an address nothing answers at is named without its password; with no address it starts,
  migrates and, on close, stops the tool's own Postgres.
- `tests/database/database.test.ts`: closing waits for every connection to close. As built, also: a
  connection the server ends while it is unused is reported, and the next query is answered on a new
  one.

`.github/workflows/checks.yml` gains a Postgres for the tests to use. As built it needs no
change: the tests start their own from the package, which `npm ci` installs on Linux too.

## Rollout

1. The embedded Postgres, the start-up script, `DATABASE_URL`, the note in `README.md`.
2. Migrations and the two tables.
3. The recorder, listening to the requester's events.
4. README: what must be installed, and what the first start prints.

## Open in this plan

- OPEN-43: whether the helper mock's model calls are recorded in the database.
- OPEN-44: two runs share the tool's own Postgres, and the first to finish stops it under the other.
- OPEN-53 *(gap, not an owner call)*: a killed run leaves the tool's own Postgres running, and it blocks every other clone and worktree on the same port.

The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: The email command writes one row to the `emails` table for each email it
  produces, and the end-to-end tests check the stored run and email from the database itself on
  every path (OPEN-47).
- 2026-12-23: One row is written per email actually produced by steps that ran. A finished run
  that is resumed, which answers from its saved email and calls nothing, adds no row; a resume
  that writes another email adds another row. The row is written by a step of the graph after
  the passing draft, so its checkpoint covers it.
- 2026-12-23: The row is stored before the run is marked succeeded. If storing fails, the run
  fails with that error.
- 2026-12-23 *(proposed)*: `hints` holds the helper's whole answer; `hints_used` is false only
  when the treatment gave the model no hints; `hints_confidence` is the answer's confidence.
- 2026-12-23: When the helper is unavailable after the requester's retries, no email is
  written; the command reports the failure and exits non-zero. This replaces the decision that
  the email is written without hints.
- 2026-12-23: The runs table keeps its `graph` column for now; nothing is changed (OPEN-48). A
  later move onto LangGraph's own facilities is left open in
  `plans/17-moving-further-onto-langgraph.md`.
- 2026-12-23: The `emails` table has no subject column. The email has no subject line, so the
  column was never used.
- 2026-12-23: Every call and every response is stored whole under the run's key, each with
  its time as UTC to the millisecond (`plans/11-checkpointer.md`).
- 2026-12-23: OPEN-10: Postgres is run by the `embedded-postgres` package for now. It is a
  stand-in to be replaced for production, and the `README.md` records that. Docker is not
  used, because the tool is not production-ready and a container makes data harder to get in
  and out.
- 2026-12-23: The first migration includes the data model for the email, beside the runs and
  the API responses.
- 2026-12-23: The data model is declared with `drizzle-orm` and migrations are managed by
  `drizzle-kit`.
- 2026-12-23: The tool gets a database to store and key API responses, to record the start of
  the model pipeline, and to hold checkpoints. It is Postgres, and it is started by the
  start-up scripts.

## Change log

- 2026-12-23: OPEN-50 taken off this plate's open list and out of the decision log's Open
  table, where a merge had put it back beside its Resolved row. The fix itself is the entry
  below that closes it.
- 2026-12-23: OPEN-53 logged (`580faef`), after a server left by a killed run in one worktree
  stopped `write-email` in the main checkout on the shared port. Nothing was built. `README.md`
  and `docs/architecture/database.md` now say how the server comes to be left, how to find it
  and the two ways past it.
- 2026-12-24: `main` at `621871a` joined the branch that gathers four fixes, in the merge commit
  that adds this entry. With it the email graph both stores its email (`store`) and stores its
  alignment score's embeddings request under the run, so OPEN-50, listed as open in main's entry
  below that marks this plate as built, is closed; OPEN-43 and OPEN-44 stay open.
- 2026-12-24: Marked as built, in the commit that adds this entry, now that the email graph
  writes the `emails` table, which was what kept the draft mark. Checked: `src/database/` brings
  the tool's Postgres up or reaches the one named, applies the migrations, and records runs,
  responses and emails; the checkpointer's tables are in the same database; `tests/database/`,
  `tests/agent/email-row.test.ts` and the end-to-end cases pass. Three items stay open and are
  listed above: OPEN-43, OPEN-44 and OPEN-50. Items marked proposed in this plate were built as
  written and stand as built, except those marked proposed on 2026-12-23 and 2026-12-24, which
  await sign-off.
- 2026-12-24: A move with no change in behaviour, in the commit that adds this entry: `wordsOf`,
  the definition of a word by which a stored email's words are counted, moved from
  `src/guards/sentences.ts` to `src/text/words.ts`, so `src/database/` imports nothing from
  `src/guards/`. Documented in `docs/architecture/text.md`.
- 2026-12-23: Built, in the commit that adds this entry: the email graph's last step, `store`
  (`src/agent/email-steps.ts`), calls `RunRecorder.storeEmail`, so `write-email` and a resume
  that produces an email each leave one row in `emails`. `ProducedEmail`, the writer's input,
  lost its form for a helper that gave no answer, which nothing on this line can produce: it now
  carries `hints`, `hintsUsed` and `hintsConfidence` directly. Held by
  `tests/agent/email-row.test.ts` against the real Postgres (one row with the right fields for a
  confident, a middling and an unsure answer; one row after a rejected draft; no row when the
  helper fails or every draft is rejected; no second row for a finished run resumed; a run whose
  row cannot be stored is recorded as failed), each seen to fail with its line undone, and by
  `tests/database/stored-email.test.ts`. `tests/e2e/support/stored-run.ts` now reads the run's
  graph and the email's tone. OPEN-47 is resolved.
- 2026-12-23: Built, in the commit that adds this entry: the one writer of the `emails` table,
  `RunRecorder.storeEmail` in `src/database/recorder.ts`, storing one produced email as one new
  row with every secret value removed, the word count counted from the stored body, and
  `UnknownRunError` for a run never started. Held by `tests/database/stored-email.test.ts`, each
  test seen to fail with its line undone. Not built yet: no command calls it, so OPEN-47 stays
  open until `write-email` does. `tests/e2e/support/stored-email.ts` is the end-to-end cases'
  check of the run row and the email row from the database itself, not yet called by a case.
- 2026-12-23: OPEN-50 closed, in the commit that adds this entry: an email run's alignment score
  stores its embeddings request under the run, one row in `api_responses` per attempt with the
  step `alignment`, the body as sent and the answer whole, four vectors of 1,536 numbers, about
  118 KB of JSON a row. Failed attempts are stored too. Tests in `tests/agent/email-graph.test.ts`.
- 2026-12-23: The commits of the entries below that name only their own commit: the change to the
  `emails` columns' descriptions is `04c386e`.
- 2026-12-23: Two known gaps closed, each from a test seen to fail without its code. When the
  tool's own Postgres cannot be given its database and stopping it fails too, both failures are
  raised together, the start failure first (`fd59c05`, `tests/groundwork/start-database.test.ts`);
  before, the stop's failure replaced the start's. That pair is an `AggregateError` and not a
  start-up error, so `src/cli.ts` does not turn it into exit code 1 with a message: the program
  ends on it as on any unexpected error. The connection pool keeps unused connections until it
  is closed (`4f416fd`, `src/database/database.ts`, `tests/database/database.test.ts`), so a
  command that forgets to close its database never ends and its test reaches its limit; with the
  driver's 10 seconds it ended late and every test passed. The cost: a connection, at most the
  pool's ten, stays open until close, and a server that ends unused connections after a while
  would cause the "lost while unused" line on standard error during a long wait (reasoned, not
  observed).
- 2026-12-23: `main` at `f104812` joined this line, in the merge commit that adds this entry. Its
  `migrations/0002_emails_without_a_subject.sql` is still unchanged, and this line's 0003 and
  0004 still follow it. The recording of a failed run raises main's `AggregateError` on a
  resumed run too, since a new run and a resume end through the same function in
  `src/agent/checkpointed-run.ts`; held by a test in `tests/agent/resume.test.ts`, seen to fail
  with that function's old ending. No open question needed a new id: main uses none of OPEN-48,
  OPEN-49 and OPEN-50.
- 2026-12-23: Four known gaps closed, each from a test seen to fail without its code.
  `tests/groundwork/start-database.test.ts` now holds a test that fails every time when the tool's
  own Postgres is stopped before its process exists and the wait in `EmbeddedServer.stop()` is
  removed; the earlier test passed about three runs in four without it (`b3f6713`, tests only).
  `tests/database/open-database.test.ts` checks the message printed on standard error when an
  unused connection is lost (`5807161`, tests only). When the database cannot be made right after
  the tool's own Postgres starts, `bringUpEmbeddedDatabase` in
  `src/database/embedded-postgres.ts` stops the server and raises `DatabaseStartError`; before,
  Postgres was left running and the driver's own error came out (`0f0c138`). When a model call
  fails and recording that also fails, `src/agent/checkpointed-run.ts` and
  `src/model/handler.ts` raise both as one `AggregateError` with the first failure first, through
  `src/failures/first-failure.ts`; before, the recorder's error hid the model's (`2c97c9f`).

- 2026-12-23: The `emails` columns' descriptions changed, in the commit that adds this entry:
  with no email written when the helper fails, a row never lacks the helper's answer. The
  comments in `src/database/schema.ts` say the same. No column and no migration changed.
- 2026-12-23: The email line joined again at `bfb6041`, in 8d772bb. Its `migrations/0002_emails_without_a_subject.sql`
  is unchanged; this line's 0003 and 0004 follow it. Every caller this line added gives
  `Database.connect` its lost-connection listener, and `src/cli/resume.ts` and
  `src/cli/list-checkpoints.ts` make their `RunRecorder` with the settings' secret values. One
  `RunNotFoundError` serves both lines. This line's open questions OPEN-42, OPEN-43 and OPEN-44
  are renumbered OPEN-48, OPEN-49 and OPEN-50; the email line's OPEN-42 (a subject and a sender's
  name in the `emails` table) is resolved by the two migrations that drop them.
- 2026-12-23: The ruling that the `graph` column stays recorded, in the commit that adds this
  entry. Nothing built.
- 2026-12-23: The migrations made to follow the released line, in the commit that adds this
  entry. `build/email` reaches `main` first, so its
  `migrations/0002_emails_without_a_subject.sql` and its snapshot are published history and are
  kept byte for byte; this line's unreleased `0002_emails_without_sender_or_subject.sql` and
  `0003_runs_name_their_graph.sql` and their snapshots are gone. After the released three,
  `drizzle-kit` wrote `migrations/0003_emails_without_a_sender.sql` (drops `sender_name`) and
  `migrations/0004_runs_name_their_graph.sql` (adds `graph`, `hello` by default). To the second
  one statement is added by hand: the released `write-email` records email runs before the
  column exists, so a run whose input names a company is set to `email`. Held by
  `tests/database/migrations.test.ts`: the released three come first and the third drops the
  subject alone; a database migrated through them, holding a hello run and an email run,
  migrates forward with no `sender_name` or `subject` and each run named by its graph.
- 2026-12-23: The two lines of work joined, in the merge commit that adds this entry: one
  `emails` migration remains, `migrations/0002_emails_without_sender_or_subject.sql`, written
  again by `drizzle-kit` from the joined declaration in `src/database/schema.ts`; it drops both
  `sender_name` and `subject`. The two earlier versions of 0002 (one dropping both columns, one
  dropping `subject` only, `migrations/0002_emails_without_a_subject.sql`) and their snapshots are
  gone. Both existed only on branches never released, so no database outside the tests has
  applied either. Held by `tests/database/migrations.test.ts`, which lists the table's columns.
- 2026-12-23: Built, in the commit that adds this entry: the `emails` table without
  `sender_name` and `subject`, in a new migration written by `drizzle-kit` from the corrected
  declaration (`migrations/0002_emails_without_sender_or_subject.sql`); the first migration is
  not edited. Dropping the two columns loses nothing: no command has ever written a row to
  `emails`. Held by `tests/database/migrations.test.ts`.
- 2026-12-23: The `emails` table corrected against the brief: no sender's name, since every
  email is from Raphie, and no subject, since the brief's emails are a body only.
- 2026-12-23: `main` merged into the email line. Both lines had fixed the same two defects, and
  `main`'s fix is kept for each: the recorder removes the program's secret values by writing what
  it stores as JSON and removing each value from that text (`680e07b`), so the email line's
  function that walked the data, `withSecretValuesRemovedFrom`, is gone; and the tool's own
  Postgres waits for its process to exist before a stop (`845e940`). Kept from the email line:
  `started_at` from the program's clock and its tests of secrets in stored rows. Every caller on
  the email line now gives `Database.connect` its listener for a lost connection.

- 2026-12-23: The `subject` column dropped from `emails`, in the commit that adds this entry:
  `migrations/0002_emails_without_a_subject.sql`, from a failing test in
  `tests/database/migrations.test.ts`. No row had been written to the table. Not built: the
  email graph still writes no row to `emails`.
- 2026-12-23: The email graph stores the helper's call under the run, one row per attempt,
  with the step `hints` and the service `helper`, on every path, and each model call under the
  step `write` (`plans/10-agent.md`, 2ae906b). The sentence above that a call to the helper is
  not stored yet no longer holds. Not built: the email graph writes no row to `emails`, whose
  `subject` column must hold a value while the email has no subject line.
- 2026-12-23: In the commit that adds this entry: `DATABASE_URL` may carry a name and password,
  and the whole address and its password (as written and as decoded) join the values the log
  removes; `RunRecorder` removes the same values from a run's input, its failure text and every
  stored request and response, beside hiding fields named as secrets. Logged as a gap: the
  checkpointer's tables are written by LangGraph and keep a model's answer that repeats the key
  (OPEN-27).
- 2026-12-23: In the commit that adds this entry: `pipeline_runs.started_at` and `finished_at`
  became UTC to the millisecond, from the program's clock, in a second migration
  (`migrations/0001_run_times_to_the_millisecond.sql`), so a run's start and end sit on the same
  clock as its calls and checkpoints. And a defect fixed: a start that gave up waiting before
  the package had spawned Postgres stopped nothing, and the Postgres it spawned a moment later
  was left running; a stop now waits for the process to exist, or the start to fail, first.
  Found when a full test run hung; reproduced by holding Node's worker threads; held by
  `tests/groundwork/start-database.test.ts`.
- 2026-12-23: Fixed in `845e940`: when the tool's own Postgres is not ready within the wait, it is
  now stopped even if its process did not exist yet when the stop was asked for. Before, that stop
  did nothing, the Postgres that appeared a moment later ran on, and the tool hung. The test is the
  one in `tests/groundwork/start-database.test.ts` for a server not ready within the wait, which had
  hung about one run in four; the commit records no hang in 40 runs with the fix. What remains of
  the plate is unchanged.
- 2026-12-23: Built in `680e07b`: the recorder removes the program's own secret values from
  everything a run stores (its input, its failure, each request and each answer), which closes
  OPEN-41; a connection lost while unused is reported on standard error and no longer ends the
  program; and finishing or failing a run that was never started is refused. Tests for each are in
  `tests/database/recorder.test.ts`, `tests/database/database.test.ts` and
  `tests/cli/test-model.test.ts`. Still open: OPEN-42, OPEN-43, and OPEN-44, logged with this entry
  (the first of two runs to finish stops the Postgres they share).
- 2026-12-23: The commits of the two "Built" entries below: the database, its migration and the
  recorder are `03505c0`; the program opening it and `test-model` storing its run are `dbb4ed7`. Since
  `64799de` the agent stores the calls, under the step `hello` (`src/agent/call-record.ts`). The
  tests in `tests/database/` and `tests/groundwork/start-database.test.ts` pass. Nothing writes to
  `emails`, and calls to the helper are not stored. Three differences between plate and code are
  logged: OPEN-41 (a key repeated in a response's text is stored in clear), OPEN-42 (`emails`
  requires a subject and a sender) and OPEN-43 (the helper mock's model calls are not stored).
- 2026-12-23: Built, in the commit that adds this entry, on top of `215fb71`: the program opens
  the database for a command that uses it, and its start-up errors end the program with exit
  code 1 and their message; `test-model` records its run under a new key, which it prints, and
  every attempt with exactly what was sent, the whole response, and `sent_at` and `answered_at`
  to the millisecond. The first migration was written again with those two columns in place of
  `created_at`: it had been applied only to throwaway test databases, and a second migration
  adding `NOT NULL` columns and dropping one would fail on any table with rows. The recorder is
  fed by the model request handler, not the requester's events (above).
- 2026-12-23: Millisecond UTC times on stored calls and responses added to the data model.
- 2026-12-23: Built, in the commit that adds this entry: the tool's own Postgres from
  `embedded-postgres` 19.0.0-beta.20, `DATABASE_URL`, `DATABASE_DIRECTORY` and `DATABASE_PORT`,
  the data model in `src/database/schema.ts` with its first migration
  (`migrations/0000_runs_responses_and_emails.sql`: `pipeline_runs`, `api_responses`, `emails`),
  the migration runner, the recorder, the start-up hook `openDatabase`, the tests' own Postgres,
  and the note in `README.md`. Departures written into the plate above: the hook runs inside the
  process that uses the database and not as a script before it; `hints_used` is two columns; the
  recorder has `failRun` and `runOf`; CI needs no Postgres of its own. Not yet built: the program
  opening the database, and the recorder being fed the model's responses.
- 2026-12-23: Millisecond UTC times on stored calls and responses added to the data model.
- 2026-12-23: OPEN-10 resolved: the embedded package. Nothing of this plate is built.
- 2026-12-23: `drizzle-orm` and `drizzle-kit` decided. The `emails` table added to the data
  model, its columns proposed. Nothing of this plate is built.
- 2026-12-23: The migration manager and the data model proposed as `drizzle-kit` and
  `drizzle-orm`, in place of `node-pg-migrate` over plain `pg`.
- 2026-12-23: Plate written.
