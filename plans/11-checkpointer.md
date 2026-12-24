# 11 — Checkpointer (DRAFT)

[← Index](00-index.md) · [09 Database](09-database.md) · [10 Agent](10-agent.md) · [12 Guards](12-guards.md) · [17 Moving further onto LangGraph](17-moving-further-onto-langgraph.md) · [Open questions](90-open-questions.md)

## Goal

Every run of the pipeline is checkpointed for its whole life, under its idempotency key, in
the database. After each step, what the run knows is saved. That serves two things:

- **Resuming.** A run that stopped part-way (a crash, an interruption, a failed step) is
  picked up from its last checkpoint, or from one the person names, by the one `resume`
  command. Steps that finished are not run again, so a model call that was paid for is not
  paid for twice.
- **Evals.** The saved history of a run, step by step, is what an evaluation reads: what went
  in, what each step produced, what each guard said, what came out.

This is also where the guards hook in (`plans/12-guards.md`): a guard is a step between
steps, so its verdict is checkpointed like any other step's result.

It depends on the database (`plans/09-database.md`) and attaches to the graph
(`plans/10-agent.md`).

## Flow

```mermaid
flowchart TD
  S[a new run starts] --> K{a run already has its key?}
  K -- no --> N[the run is recorded under its key, which is printed]
  K -- yes --> T[refused, naming the key, exit 2: nothing is written or sent]
  RS[resume: a run key, and a checkpoint id or none] --> RK{a run has that key?}
  RK -- no --> RX[refused, naming the key, exit 2: no run is created]
  RK -- yes --> RC{the checkpoint named, or the run's last, exists?}
  RC -- no --> CX[refused, naming it, exit 2: nothing is sent]
  RC -- "yes, and nothing is left to run" --> D[its saved result is printed; nothing is run again]
  RC -- "yes, and steps are left" --> R[LangGraph continues the graph from it, on the model the run first used]
  N --> G[step runs]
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

The requester makes a fresh key for each request it sends, and the retries of that one request
reuse it. A request's key is not derived from the run's key (Decided, 2026-12-23): a run's
calls are already tied to the run by being stored under its key. *(Superseded: with a run key,
a request's key was to be derived from the run's key and the step that sends it, so that a
resumed run repeated a request under the key it first went out with.)*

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
accepted `--resume <key>` to continue or re-read a run; removed by OPEN-25.)* A new run is
never given a key a run already has: that is refused with `RunKeyTakenError`, naming the key,
exit code 2, writing nothing. Two commands *(names proposed)*, both built:
- `list-checkpoints <run key>`: the run's checkpoints, oldest first, one line each: its id,
  the step whose result it holds, and its UTC time to the millisecond. The copy of a checkpoint
  that a resumed run begins with (LangGraph's own) is named for the step of the checkpoint it
  copies and says which one it was resumed from.
- `resume <run key> [--from <checkpoint id>]`: runs the steps after that checkpoint again, or
  after the run's last checkpoint when none is named, under the same key, asking for nothing.
  It resumes a run of any graph: the run's row names the graph that made it, and the command
  opens the run with that graph. Its new checkpoints are added beside the old, which are kept.
  From a checkpoint with nothing left to run it prints the saved result and sends nothing. No
  other command has a resume option.
- A run key or checkpoint id that names nothing is an error naming it, with exit code 2, and
  creates no run.

**The one resume** (`src/agent/resume.ts`): every resume goes through `resumeRun(graph, { runKey,
checkpointId? }, recorder)`. It is a thin layer over LangGraph's checkpointer, which does the
storing and the restarting. It adds only our run keys (it confirms a run has the key, from the
runs table), our errors (`RunNotFoundError`, `CheckpointNotFoundError`, and
`RunWithoutCheckpointsError` for a run recorded before LangGraph saved its first checkpoint),
and the run's row, marked started again as the resume begins and finished or failed as it
ends. Each step stores its own calls, as on a new run. It holds no state of its own: the state
is LangGraph's.

**Which graph made a run**: the runs table's `graph` column, `hello` or `email`, written when
the run starts (migration `migrations/0004_runs_name_their_graph.sql`, which names an earlier
run `email` when its input names a company, as only the email graph's does, and `hello`
otherwise). The column stays for now (OPEN-48); moving it into LangGraph's own checkpoint
metadata is the first candidate in `plans/17-moving-further-onto-langgraph.md`, left open.

**The model a run first used**: chosen by the request handler as the run starts and saved in
the graph's state, so it is in every checkpoint. Every call the run makes, every call rebuilt
from a checkpoint, and every resume asks the handler for that model, whatever it would choose
now. A model no provider offers any more is refused with `ModelNotOfferedError`, naming it,
before anything is sent.

**Rebuilding a call**: from any checkpoint, the prompt is the request the state holds, or, in
the first checkpoint, the input as given, which LangGraph keeps under its first step (START);
the call is what the model request handler would send for that prompt (`callFor`), kept to the
model the checkpoint holds. The body is equal to the first, byte for byte. Two things in a
resent call are not the first's: the request's id and its idempotency key, which the requester
makes fresh for every request, by decision (Decided, 2026-12-23). *(Superseded: the model was the handler's choice at the time of the resume and not
read from the checkpoint; OPEN-28, resolved.)*

**History** (`src/agent/`): `historyOf(runKey)` returns the run's checkpoints in order, for
an evaluation to read. `show-run <key>` on the command line prints it *(proposed)*.

**Secrets**: state that is checkpointed holds no key. The model's key lives in the provider,
never in the graph's state.

## Tests

Written first, against a real Postgres:

- `tests/agent/checkpointer.test.ts`:
  - a finished run has a checkpoint for each step, in order, under its key;
  - a run whose second step fails, then resumed, does not repeat the first step: the service
    the first step calls receives one request in all *(superseded: "then run again under the
    same key")*;
  - a finished run resumed returns the saved result and calls nothing;
  - a new run under a key a run already has is refused and calls nothing;
  - two runs under different keys do not see each other's state;
  - a guard's verdict is in the checkpoint after the guard;
  - when the checkpoint cannot be written, the run stops with an error naming the step;
  - no checkpoint holds the model's key.
- `tests/cli/test-model.test.ts`: the key is printed; `--resume` is refused. *(Superseded:
  `--resume` with the key printed the saved answer and sent no second request.)*
- `tests/cli/resume.test.ts`: `list-checkpoints` lists each checkpoint's id, step and time, in
  order; `resume` from an early checkpoint sends the identical call and asks nothing; without
  `--from` it continues from the last checkpoint; unknown keys and ids exit 2 naming them,
  printing nothing before the error and creating no run; an email-graph run is listed, shown
  and resumed through the same commands.
- `tests/agent/resume.test.ts`: both graphs resumed through `resumeRun`, from the last
  checkpoint and from one named; each asks the model the run first used though the handler
  would now choose another; a key no run has, a checkpoint the run does not have, and a run
  with no checkpoint are refused, naming them, sending nothing.
- `tests/cli/run-key-taken.test.ts`: a new run under a used key is the person's mistake (exit
  2), prints nothing, writes nothing and sends nothing.

- `tests/checkpointer/rebuild.test.ts`: from any checkpoint of a run, the prompt and the call
  that followed it are rebuilt and equal, byte for byte, what was first sent, for the model the
  run first used; a run resumed from that checkpoint sends that same call.
- `tests/checkpointer/timeline.test.ts`: every checkpoint and every stored call and response
  of a run carries a UTC time to the millisecond; read back in order by the run's key, they
  give each step's duration, and the durations add up to the run's.

## Rollout

1. After plates 09 and 10.
2. The saver attached to the hello graph; the key printed; `--resume`.
3. *(Dropped, 2026-12-23: requests' keys derived from the run's key; see Decided.)*
4. `historyOf` and `show-run`.

## Open in this plan

- OPEN-26: a checkpoint that cannot be saved does not stop the run with an error naming the
  step.
- OPEN-49: how far, and when, to move onto LangGraph's own facilities
  (`plans/17-moving-further-onto-langgraph.md`); left open and not being worked on.

The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: Requests' keys are not derived from the run's key. Each request keeps a fresh
  key of its own, shared by its retries. Deriving it would buy nothing here: a run's calls are
  already stored under the run's key; neither service the tool calls is known to treat a
  repeated key as a repeat; and a resume from an earlier checkpoint is meant to ask the model
  again, which a service that did honour the key would answer with the old result. This
  replaces the proposal in Data model and the third rollout step.
- 2026-12-23: The run's row keeps the `graph` column for now; nothing is changed. Which graph made
  a run is a fact about the run, said once, and the viewer stays out of LangGraph's own tables
  (OPEN-48).
- 2026-12-23: The system leans on LangGraph only lightly today; as it grows, the intent is to
  move fully onto LangGraph's own facilities. That move is not being acted on now and is left
  open (OPEN-49, `plans/17-moving-further-onto-langgraph.md`).
- 2026-12-23: A resume asks for the model the run first used. The model is saved in the run's
  state when the run starts, so every checkpoint holds it, and every call and every resume asks
  the request handler for it (OPEN-28).
- 2026-12-23: The same function resumes the hello graph and the email graph.
- 2026-12-23: The resume is thin. LangGraph's checkpointer keeps doing the storing and the
  restarting; our layer adds only run keys, our errors and the record of calls. There is no
  second state model.
- 2026-12-23: There is one resume: a thin layer of our own over LangGraph's checkpointer, and
  one function that every resume goes through. It takes a run key and an optional checkpoint
  id, confirms both exist, and continues the graph. One `resume` command calls it; with no
  checkpoint named it resumes from the run's last checkpoint. An unknown run key or checkpoint
  id is an error naming it, with exit code 2, and creates no run. No other command has a
  resume option, and there is no second path that resumes: a new run is never continued under
  a key a run already has.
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

- 2026-12-24: Checked on the owner's instruction to mark the plates that are built; this one keeps its draft mark, because it is built in part. Not built: requests' keys are not derived from the run's key (rollout step 3; the requester makes a random key for each request), there is no `show-run` command (rollout step 4), and a checkpoint that cannot be saved does not stop the run with an error naming the step (OPEN-26). The saver, the saved steps and the one `resume` command are built.
- 2026-12-23: In the commit that adds this entry, an email run's alignment score stores its
  embeddings request under the run (OPEN-50). A run resumed from a checkpoint before the
  `alignment` step sends that request again and stores it again under a new request key; resumed
  from the checkpoint after it, it sends and stores nothing. Tests in
  `tests/agent/email-checkpoints.test.ts`.
- 2026-12-23: Requests' keys stay fresh per request: the proposal to derive them from the
  run's key is dropped, in Data model, Edge contracts and Rollout. No code changes.
- 2026-12-23: The email line joined again at `bfb6041`, in 8d772bb: `resume` and
  `list-checkpoints` make their `RunRecorder` with the settings' secret values, and the run a
  resume continues is recorded by the same printers as before. OPEN-42 and OPEN-43 are renumbered
  OPEN-48 and OPEN-49.
- 2026-12-23: The rulings on where a run records its graph and on moving further onto LangGraph
  recorded, with the stub plate `plans/17-moving-further-onto-langgraph.md`, in the commit that
  adds this entry. Nothing built.
- 2026-12-23: The resume driven end to end, in ca80fc3: `tests/e2e/resume.e2e.test.ts` runs a
  finished `test-model` run resumed from its last checkpoint (nothing sent, the saved answer
  printed), one resumed from its first (the identical request sent again), a `write-email` run
  resumed from its last checkpoint and from the ones holding the hints and the passed draft, a
  checkpoint the run does not have and a run key no run has (exit 2, nothing sent, no run
  created), against recordings (`plans/16-end-to-end-tests.md`). The migration that adds
  `graph` is now `migrations/0004_runs_name_their_graph.sql` (f1b594b), after the released
  `0002_emails_without_a_subject.sql`, and names the email runs recorded before it `email`.
- 2026-12-23: Built, in d7b1b8d, 4b71b8e, 99994d4 and 4ead97b, the one resume and the model a
  run first used. `resumeRun` in `src/agent/resume.ts` is the only code that continues a run;
  `resumeHello` and `resumeEmail` call it, and `resume <run key> [--from <checkpoint id>]`
  (`src/cli/resume.ts`) picks the graph from the runs table's new `graph` column (migration
  0003; OPEN-48 logged on where that is recorded). `resumeCheckpointed` is gone, and
  `runCheckpointed` only starts new runs: a used key raises `RunKeyTakenError`, which the
  command line says alone with exit 2. The handler can be kept to a named model
  (`src/model/handler.ts`, `keptTo` and `chosenModel`); both graphs save the model in their
  state and ask it on every call, and `rebuiltHelloCall` rebuilds for it, resolving OPEN-28.
  Flow, edge contracts and tests above changed to match. Still not built: requests' keys
  derived from the run's key; a named failure when a checkpoint cannot be saved (OPEN-26);
  `show-run`.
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
- 2026-12-23: Two things this plate relies on are built (`dbb4ed7`): a run of `test-model` has a key,
  which is printed, and each stored call carries when it was sent and answered, as UTC to the
  millisecond, in the columns `sent_at` and `answered_at` where this plate proposed `recorded_at`. The
  checkpointer itself, `--resume`, and requests' keys derived from the run's key are not built.
- 2026-12-23: The complete record and the UTC millisecond time on every record written into
  the data model and the tests. Not built.
- 2026-12-23: Plate written.
