# 13 — Email viewer (DRAFT)

[← Index](00-index.md) · [02 Command line](02-command-line.md) · [09 Database](09-database.md) · [11 Checkpointer](11-checkpointer.md) · [Open questions](90-open-questions.md)

## Goal

A person can look back at what the tool wrote. At the command line they are shown the
recorded prompts, pick one, and see the body of the email it produced.

Every run's inputs and its result are already in the database under the run's idempotency
key (`plans/09-database.md`). The viewer only reads: it lists what was asked, and for the
one chosen it prints the email as written, or the error if that run failed. It calls no
model, writes no file and changes no row.

## Flow

```mermaid
flowchart TD
  V[the person starts the viewer] --> L[read the recorded prompts, newest first]
  L -- the database cannot be reached --> U[say so; exit 1]
  L -- none recorded yet --> N[say there is nothing to show; exit 0]
  L --> S[show them as a numbered list]
  S --> C{the person picks one}
  C -- nothing, or not a number on the list --> R[say what was expected and show the list again]
  C -- end of input --> X[exit 0]
  C -- one on the list --> Q[read that run's result by its key]
  Q -- the run failed --> E[list the error: the step and the reason]
  Q -- the run has not finished --> W[say so, and how to resume it]
  Q -- an email --> B[print the body as written]
```

## Data model

Nothing new is stored. The viewer reads `pipeline_runs` and `emails`
(`plans/09-database.md`).

**A recorded prompt**, as the list shows it *(proposed)*: when it was asked (UTC), the
recipient's name, the company's name, the tone, and whether the run succeeded, failed or is
unfinished. The description a person typed is long, so the list shows its start and the full
text is shown with the body.

**The body** is printed exactly as stored: nothing added, trimmed or reflowed.

## Edge contracts

**The command** *(name proposed)*: `show-email`.
- With no argument it shows the list and asks which one.
- `show-email <run key>` prints that run's body without asking, so it works in a script
  and with input that is not a terminal.
- Exit 0 when a body was printed or there was nothing to show; 1 when the chosen run failed
  or the database could not be reached; 2 for a key no run has.

**The queries** live in the data layer, `src/database/`: one that lists recorded prompts and
one that reads a run's result by its key. The command depends on those two functions and on
nothing else of the database.

## Tests

Written first, against the real database, with no model call:

- `tests/database/recorded-prompts.test.ts`: the list holds every run, newest first, each
  with its inputs and its state; a run's result is its email's body, byte for byte; a failed
  run's result is its error; an unknown key raises a named error.
- `tests/cli/show-email.test.ts`: with two runs recorded, the list shows both and picking
  the second prints its body and not the first's; a failed run lists its error and exits 1;
  an answer that is not on the list is asked again; `show-email <run key>` prints the body
  with nothing asked; an unknown key exits 2 naming it; with nothing recorded it says so and
  exits 0.

## Rollout

1. The two queries and their tests, on the tables of plate 09.
2. The command and its tests.

Its real use begins once a command writes an email.

## Open in this plan

Nothing is logged as open. The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: The tool has an email viewer at the command line: the person selects from the
  recorded prompts and is shown the body of the email that run produced. This replaces the
  two decisions below.
- 2026-12-23 *(superseded)*: The file is made by an email file module that rides on the data
  layer: it runs the queries that reassemble the email as written and writes it to disk.
- 2026-12-23 *(superseded)*: When a run is checkpointed as done, the command line shows the
  email, or lists the error if it failed. The person can then have the email written as a
  `.eml` file into an `emails/` folder that git ignores.

## Change log

- 2026-12-23: Rewritten as a viewer and renamed from `plans/13-email-file.md`. The `.eml`
  file, its module and the `emails/` folder are dropped. Nothing built.
- 2026-12-23: Corrected against the brief: no email address and no subject line exist in what
  the tool asks, receives or writes, and every email is from Raphie.
- 2026-12-23: Plate written. Nothing built.
