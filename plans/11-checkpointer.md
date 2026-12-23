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

**The command line**: a command that runs the pipeline prints the run's key. *(Superseded: it
accepted `--resume <key>` to continue or re-read a run; removed by OPEN-25.)* Two commands
*(names proposed)*, both built:
- `list-checkpoints <run key>`: the run's checkpoints, oldest first, one line each: its id,
  the step whose result it holds, and its UTC time to the millisecond. The copy of a checkpoint
  that a resumed run begins with (LangGraph's own) is named for the step of the checkpoint it
  copies and says which one it was resumed from.
- `resume <run key> --from <checkpoint id>`: runs the steps after that checkpoint again, under
  the same key, asking for nothing. Its new checkpoints are added beside the old, which are
  kept. From a checkpoint with nothing left to run it prints the saved answer and sends nothing.
- A run key or checkpoint id that names nothing is an error naming it, with exit code 2.

**Rebuilding a call**: from any checkpoint, the prompt is the request the state holds, or, in
the first checkpoint, the input as given, which LangGraph keeps under its first step (START);
the call is what the model request handler would send for that prompt (`callFor`). The body is
equal to the first, byte for byte. Two things in a resent call are not the first's: the
request's id and its idempotency key, which the requester makes fresh for every request until
requests' keys are derived from the run's key (rollout step 3); and the model, which is the
handler's choice at the time of the resume and not read from the checkpoint (OPEN-28).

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
- `tests/cli/test-model.test.ts`: the key is printed; `--resume` is refused. *(Superseded:
  `--resume` with the key printed the saved answer and sent no second request.)*
- `tests/cli/resume.test.ts`: `list-checkpoints` lists each checkpoint's id, step and time, in
  order; `resume` from an early checkpoint sends the identical call and asks nothing; unknown
  keys and ids exit 2 naming them.

- `tests/checkpointer/rebuild.test.ts`: from any checkpoint of a run, the prompt and the call
  that followed it are rebuilt and equal, byte for byte, what was first sent; a run resumed
  from that checkpoint sends that same call.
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

- 2026-12-23: The checkpoint tables are not searched for the program's secrets (OPEN-27). This
  is a known limit, accepted: the model is never given the key and so has nothing to repeat; the
  only ways a secret reaches a checkpoint are a person typing it into a prompt or a faulty
  service echoing it. The saver's serializer is left as LangGraph made it, so a checkpoint stays
  exactly what was sent.
- 2026-12-23: `test-model --resume <key>` is removed (OPEN-25). A resume reads no prompt and
  never starts a new run: a run key or a checkpoint id that no run has is an error that names
  it, with exit code 2.
- 2026-12-23: Resuming is from a checkpoint. The command line lists a run's checkpoints by
  its idempotency key, and a run is resumed from a chosen checkpoint. A checkpoint holds
  enough to rebuild the prompt and the call that followed it exactly and identically, so a
  resume asks the person for nothing.
- 2026-12-23: Everything is recorded and keyed to the run's key: every call, every response,
  every checkpoint, whole. Every record carries its time as UTC to the millisecond, so an
  evaluation can rebuild turn times exactly and a run can be paused, resumed and evaluated at
  will.
- 2026-12-23: A checkpointer, built on the database, uses the idempotency key to checkpoint a
  request for its whole lifecycle, to support evals and resuming.
- 2026-12-23: The guards module hooks in at the checkpointer.

## Change log

- 2026-12-23: The two lines of work joined, in the merge commit that adds this entry: a run
  resumed from a chosen checkpoint also waits for each step's checkpoint before the next step
  starts, as a new or continued run does; the rebuilt call carries the step's kind of request,
  as the call first sent did.
- 2026-12-23: OPEN-27 resolved as a known limit, in the commit that adds this entry: the
  checkpoint tables are not searched for the program's secrets, and the saver's serializer is
  not changed. The limit is stated in `docs/architecture/agent.md` and
  `docs/architecture/database.md`. Nothing built.
- 2026-12-23: Built, in the commit that adds this entry: `list-checkpoints <run key>` and
  `resume <run key> --from <checkpoint id>`, on the proposed names (`src/cli/list-checkpoints.ts`,
  `src/cli/resume.ts`); `resumeHello` and `rebuiltHelloCall` in `src/agent/hello.ts`, over
  `resumeCheckpointed` and `savedChannelsAt` in `src/agent/checkpointed-run.ts`; the handler's
  `callFor`, which says what it would send without sending it. `test-model --resume` removed
  (OPEN-25). Checkpoints in the history now carry their id, and the step each holds is read
  from the checkpoint it was made from, so a resumed run's branch is named right. Tested first in
  `tests/checkpointer/rebuild.test.ts` and `tests/cli/resume.test.ts`. A resent call's body is
  the first's, byte for byte; its request id and idempotency key are new (rollout step 3 not
  built), and its model is chosen again (OPEN-28, logged).
- 2026-12-23: Resuming from a chosen checkpoint decided; the commands are in
  `plans/13-email-viewer.md` and `plans/02-command-line.md`. Not built: what exists resumes a
  run by its key alone.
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
- 2026-12-23: The complete record and the UTC millisecond time on every record written into
  the data model and the tests. Not built.
- 2026-12-23: Plate written.
