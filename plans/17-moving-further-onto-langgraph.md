# 17 — Moving further onto LangGraph (DRAFT, stub)

[← Index](00-index.md) · [09 Database](09-database.md) · [10 Agent](10-agent.md) · [11 Checkpointer](11-checkpointer.md) · [13 Email viewer](13-email-viewer.md) · [Open questions](90-open-questions.md)

## Goal

A record of where the program's own code stands beside LangGraph's, and of the intent to move
onto LangGraph's own facilities as the system grows. Nothing in this plate is being built.

Today LangGraph runs the two graphs (`src/agent/hello.ts`, `src/agent/email-graph.ts`) and, through
its Postgres saver, stores every checkpoint and restarts a run from one. Our own code and tables
hold the rest:

- the run's key, as the key of the runs table, `pipeline_runs` (`plans/09-database.md`);
- which graph made a run, in that table's `graph` column, read by `resume`, `list-checkpoints`
  and `show-email` to open the run with its own graph (`src/agent/saved-runs.ts`,
  `src/cli/resume.ts`);
- the record of every call a run makes, in `api_responses`;
- the resume layer's checks (`src/agent/resume.ts`): that a run has the key, that the checkpoint
  named is one of the run's, and the run's row marked as a resume starts and ends.

**The first known candidate** *(proposed)*: a run's graph could be carried in LangGraph's
checkpoint metadata, which holds the checkpoint's source, its step and its parents, and accepts
extra fields of ours, so that a resume reads everything it needs from the checkpoint. This has
been read in the package's types (`CheckpointMetadata` in
`node_modules/@langchain/langgraph-checkpoint/dist/types.d.ts`) and not yet tested. Two things
bear on it: the viewer lists runs from our tables, not from the saver's; and a run that stopped
before its first checkpoint has no metadata at all.

## Open in this plan

- OPEN-43: how far, and when, to move onto LangGraph's own facilities. Left open by the owner and
  not being worked on.

## Decided

- 2026-12-23: The run's row keeps the `graph` column for now; nothing is changed.
- 2026-12-23: The system leans on LangGraph only lightly today; as it grows, the intent is to
  move fully onto LangGraph's own facilities.
- 2026-12-23: That move is not being acted on now and is left open (OPEN-43).

## Change log

- 2026-12-23: Plate written, as a stub, in the commit that adds it. Nothing built.
