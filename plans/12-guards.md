# 12 — Guards (DRAFT, stub)

[← Index](00-index.md) · [10 Agent](10-agent.md) · [11 Checkpointer](11-checkpointer.md) · [Open questions](90-open-questions.md)

## Goal

A module of checks that the pipeline runs on what it is about to pass on: a guard looks at
the run's state at one point and says whether it may go further. Guards are not built and not
yet designed. This plate records where they attach, so that the agent and the checkpointer
are built with the place for them.

## Flow

```mermaid
flowchart TD
  S[a step finishes] --> G[the guards set for that point run on the state]
  G -- all pass --> N[the next step]
  G -- one fails --> F[what happens then is not decided: stop, or send the step back to be redone]
  G --> C[each verdict is saved with the checkpoint, pass or fail]
```

## Edge contracts

*(Proposed. Only the attachment is fixed.)*

**Where they attach** (decided): at the checkpointer (`plans/11-checkpointer.md`). A guard
runs as a step of the graph between two others, so its verdict is checkpointed, a resumed run
does not repeat a guard that already passed, and an evaluation can read every verdict.

**A guard** (`src/guards/`): a name, and a check that takes the state and returns a verdict:
passed or failed, with the reasons. A guard decides nothing about what follows a failure;
the graph does.

**Verdicts in the state**: the list of verdicts so far is part of the graph's state.

## Not yet designed

- Which guards exist. The brief's output constraints (`docs/challenge-brief.md`, section 6)
  are checks of this kind, on the finished email.
- What a failed guard leads to.
- Whether a guard may itself ask a model.

## Tests

None until a guard is designed. The checkpointer's tests use a stand-in guard to prove that a
verdict is saved (`plans/11-checkpointer.md`).

## Open in this plan

Nothing is logged as open. The module awaits its design.

## Decided

- 2026-12-23: There will be a guards module. It is not built yet; it hooks in at the
  checkpointer.

## Change log

- 2026-12-23: Stub written.
