# 11 — Checkpointer (DRAFT)

[← Index](00-index.md) · [09 Database](09-database.md) · [10 Agent](10-agent.md) · [12 Guards](12-guards.md) · [Open questions](90-open-questions.md)

## Goal

Every run of the pipeline is checkpointed for its whole life, under its idempotency key, in
the database. After each step, what the run knows is saved. That serves two things:

- **Resuming.** A run that stopped part-way (a crash, an interruption, a failed step) is
  picked up from its last checkpoint under the same key. Steps that finished are not run
  again, so a model call that was paid for is not paid for twice.
- **Evals.** The saved history of a run, step by step, is what an evaluation reads: what went
  in, what each step produced, what each guard said, what came out.

This is also where the guards hook in (`plans/12-guards.md`): a guard is a step between
steps, so its verdict is checkpointed like any other step's result.

It depends on the database (`plans/09-database.md`) and attaches to the graph
(`plans/10-agent.md`).

## Flow

```mermaid
flowchart TD
  S[a run starts] --> K{was a key given?}
  K -- no --> N[a new key is made, and printed]
  K -- yes --> L{checkpoints exist under it?}
  L -- no --> N2[a new run under that key]
  L -- "yes, and the run finished" --> D[its saved result is returned; nothing is run again]
  L -- "yes, and it stopped part-way" --> R[the run continues from its last checkpoint]
  N --> G[step runs]
  N2 --> G
  R --> G
  G --> C[the state after the step is saved under the key]
  C -- cannot be saved --> F[the run stops and says so: a step with no checkpoint could be repeated on resume]
  C --> Q{a guard follows?}
  Q -- yes --> V[guard runs; its verdict is part of the state, so it is saved too]
  V --> G
  Q -- no more steps --> E[final checkpoint; the run is marked finished]
```

## Data model

**The idempotency key** is the run's key: one per run of the pipeline, made when the run
starts or supplied to resume one. It is the checkpointer's thread, the key of the run's row
and of its stored API responses (`plans/09-database.md`).

Today the requester makes a fresh key for each request it sends. With a run key, a request's
key is derived from the run's key and the step that sends it *(proposed)*, so a resumed run
repeats a request under the key it first went out with, and two different steps of one run
never share a key.

**Checkpoints**: after every step, the graph's whole state, the step that produced it and
its place in the run's history. Kept for good: a later checkpoint never replaces an earlier
one (`AGENTS.md`, rule 8).

**The complete record.** Everything that happens in a run is stored, keyed to the run's
key: every call to the model or to another service exactly as sent, every response whole,
and every checkpoint. Nothing is sampled or summarised. From the run's key alone a run can
be paused, resumed from any checkpoint, or evaluated after the fact.

**Time on every record.** Each checkpoint, and each stored call and response, carries the
moment it happened as UTC to the millisecond, taken when it happened and not when it was
written. An evaluation can then rebuild a run's timeline exactly: how long each step took,
how long each call waited, and where the time between steps went. *(Proposed: a
`recorded_at` column of type `timestamptz(3)` on the stored calls and responses; for
checkpoints, the same value in each checkpoint's metadata, since the saver's package owns
its tables' columns.)*

**The saver** *(proposed)*: `@langchain/langgraph-checkpoint-postgres`, LangGraph's own
Postgres checkpointer. It creates and owns its tables, in the database of plate 09, and uses
the same `pg` pool.

## Edge contracts

**Attaching**: the graph is compiled with the saver; a run is invoked with its key as the
thread. Nothing in a step knows it is being checkpointed.

**The command line**: a command that runs the pipeline prints the run's key, and accepts
`--resume <key>` *(spelling proposed)* to continue or re-read a run.

**History** (`src/agent/`): `historyOf(runKey)` returns the run's checkpoints in order, for
an evaluation to read. `show-run <key>` on the command line prints it *(proposed)*.

**Secrets**: state that is checkpointed holds no key. The model's key lives in the provider,
never in the graph's state.

## Tests

Written first, against a real Postgres:

- `tests/agent/checkpointer.test.ts`:
  - a finished run has a checkpoint for each step, in order, under its key;
  - a run whose second step fails, then run again under the same key, does not repeat the
    first step: the service the first step calls receives one request in all;
  - a finished run invoked again under its key returns the saved result and calls nothing;
  - two runs under different keys do not see each other's state;
  - a guard's verdict is in the checkpoint after the guard;
  - when the checkpoint cannot be written, the run stops with an error naming the step;
  - no checkpoint holds the model's key.
- `tests/cli/test-model.test.ts`: the key is printed; `--resume` with it prints the saved
  answer and the model's service receives no second request.

- `tests/checkpointer/timeline.test.ts`: every checkpoint and every stored call and response
  of a run carries a UTC time to the millisecond; read back in order by the run's key, they
  give each step's duration, and the durations add up to the run's.

## Rollout

1. After plates 09 and 10.
2. The saver attached to the hello graph; the key printed; `--resume`.
3. Requests' keys derived from the run's key.
4. `historyOf` and `show-run`.

## Open in this plan

Nothing is logged as open. The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: Everything is recorded and keyed to the run's key: every call, every response,
  every checkpoint, whole. Every record carries its time as UTC to the millisecond, so an
  evaluation can rebuild turn times exactly and a run can be paused, resumed and evaluated at
  will.
- 2026-12-23: A checkpointer, built on the database, uses the idempotency key to checkpoint a
  request for its whole lifecycle, to support evals and resuming.
- 2026-12-23: The guards module hooks in at the checkpointer.

## Change log

- 2026-12-23: The email graph is compiled with the saver and run under the run's key, as the
  hello graph is (`plans/10-agent.md`, 2ae906b). The run waits for each step's checkpoint to be
  saved before the next step starts; LangGraph's default saved it while the next step ran. A
  stopped email run continues from its last checkpoint and repeats no finished step; a finished
  one answers with its saved email, or raises its saved failure, and calls nothing. Still not
  built: requests' keys derived from the run's key; a named failure when a checkpoint cannot be
  saved (OPEN-26); `show-run`.
- 2026-12-23: Built, in the commit that adds this entry, on the proposed saver,
  `@langchain/langgraph-checkpoint-postgres` 1.2.0, pinned, on the database's pool
  (`src/agent/checkpointer.ts`, `src/agent/checkpointed-run.ts`). The hello graph is compiled
  with it, under the run's key as the thread; a stopped run continues from its last checkpoint
  and a finished one returns its saved answer and calls nothing. `test-model --resume <key>`,
  spelled as proposed. `helloHistory` is the proposed `historyOf`, for the one graph there is.
  The guards' hook point *(proposed)*: a guard is a name and a judge whose verdict joins the
  state, run as a step after the model's (`src/agent/hello.ts`); plate 12 is not built, and the
  tests use a stand-in. Time on every record, built and departing from the proposal: the
  stored calls carry `sent_at` and `answered_at`, as ruled in `plans/09-database.md`, in place
  of one `recorded_at`; the checkpoints use LangGraph's own `ts`, the UTC time to the
  millisecond at which each is made, in place of a copy in the metadata; and the run's
  `started_at` and `finished_at` became millisecond times from the program's clock, so a run's
  spans add up exactly (`src/agent/timeline.ts`, `tests/checkpointer/timeline.test.ts`). Not
  built: requests' keys derived from the run's key (rollout step 3); the stop with an error
  naming the step when a checkpoint cannot be saved, and its test (OPEN-26); `show-run`.
- 2026-12-23: Two things this plate relies on are built (`dbb4ed7`): a run of `test-model` has a key,
  which is printed, and each stored call carries when it was sent and answered, as UTC to the
  millisecond, in the columns `sent_at` and `answered_at` where this plate proposed `recorded_at`. The
  checkpointer itself, `--resume`, and requests' keys derived from the run's key are not built.
- 2026-12-23: The complete record and the UTC millisecond time on every record written into
  the data model and the tests. Not built.
- 2026-12-23: Plate written.
