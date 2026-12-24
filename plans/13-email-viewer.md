# 13 — Email viewer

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

**Runs that wrote no email** *(proposed)*. `write-email` stores each email it produces as a row
(`plans/09-database.md`), so an email run is shown through its row. The runs with no row are
`test-model`'s hello runs (`plans/10-agent.md`), and email runs recorded before the graph stored
its email. *(Superseded: no command writes an email yet, so the only runs recorded are
`test-model`'s hello runs.)* A hello run's prompt is the input of the
model request they were given, and that is what the list shows for them. A run that succeeded and
wrote no email is shown with its prompt and the answer its graph saved in its last checkpoint
(`plans/11-checkpointer.md`), printed as stored, as a body is. The emails path does not change
for it: a run that has an email row is always shown through that row, and the query that reads a
run's result says "succeeded, no email" rather than guessing at a body. As built, a run with an
email shows the brief's answers from its email row (the recipient, the company, the tone, the
description); a run with none shows its recorded input. When the email command exists, its input
is shown in the list the same way the email row is.

**The step a failed run stopped at** is read from its checkpoints: the step its last checkpoint
had still to run. Today that is read with the hello graph, the one graph there is.

## Edge contracts

**The command** *(name proposed)*: `show-email`.
- With no argument it shows the list and asks which one.
- `show-email <run key>` prints that run's body without asking, so it works in a script
  and with input that is not a terminal.
- Exit 0 when a body was printed or there was nothing to show; 1 when the chosen run failed
  or the database could not be reached; 2 for a key no run has.
  As built, a run that has not finished is a 1 as well *(proposed)*: there is no body to
  show, so a script that asked for one is told no.
- With no argument and an input that ends before a number is given, it exits 0 without
  showing anything, so input that is not a terminal never leaves it waiting.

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

Nothing logged. Where a run records its graph, which the viewer reads to open the run with that
graph, is ruled (OPEN-48): the runs table's `graph` column, for now.

The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: The run's row keeps the `graph` column for now, and the viewer reads it there,
  staying out of LangGraph's own tables (OPEN-48; `plans/17-moving-further-onto-langgraph.md`).
- 2026-12-23: An unfinished run is resumed with the one `resume` command; the viewer resumes
  nothing and has no resume option of its own (`plans/11-checkpointer.md`).
- 2026-12-23: The tool has an email viewer at the command line: the person selects from the
  recorded prompts and is shown the body of the email that run produced. This replaces the
  two decisions below.
- 2026-12-23 *(superseded)*: The file is made by an email file module that rides on the data
  layer: it runs the queries that reassemble the email as written and writes it to disk.
- 2026-12-23 *(superseded)*: When a run is checkpointed as done, the command line shows the
  email, or lists the error if it failed. The person can then have the email written as a
  `.eml` file into an `emails/` folder that git ignores.

## Change log

- 2026-12-24: In the commit that adds this entry, the email graph stores each email it produces
  as a row of `emails`, so the viewer shows an email run through its row, under the `To:`,
  `Tone:` and `Description:` lines; before, every email run was shown from what its graph saved,
  under a `Prompt:` line. The viewer's code is unchanged but for its opening comment
  (`src/cli/show-email.ts`). Held by two tests in `tests/cli/resume.test.ts`, one of which plants
  a later row and sees that row shown, and by the end-to-end email cases, which run
  `show-email <key>` in a process of its own after `write-email`
  (`plans/16-end-to-end-tests.md`).
- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/cli/show-email.ts` lists the recorded prompts and prints the chosen run's email or its error, and `tests/cli/show-email.test.ts` passes. It reads the `emails` table, which the email graph writes as of the entry above (OPEN-47, resolved; plate 09). Items marked proposed in this plate were built as written and stand as built.
- 2026-12-23: Built, in the commit that adds this entry: the viewer removes the settings'
  secret values from everything it prints (the listed prompts, the prompt, the saved answer,
  the email and a failure), since a saved checkpoint is stored with its secrets in place and a
  model can repeat a key it was shown. Found by the release's review; held by a test in
  `tests/cli/show-email.test.ts`.
- 2026-12-23: The ruling on where a run records its graph recorded, in the commit that adds
  this entry. Nothing built.
- 2026-12-23: Built, in 4b71b8e: a recorded prompt carries the graph that ran it, read from
  the runs table's `graph` column, and the viewer reads a run with that graph
  (`src/agent/saved-runs.ts`): a hello run's saved answer, or an email run's saved email and
  the step it stopped at. An unfinished run is told to resume with `resume <run key>`, or with
  `--from <checkpoint id>`, in place of `test-model --resume`.
- 2026-12-23: Built, in the commit that adds this entry: the two queries,
  `recordedPrompts` and `resultOf` (`src/database/recorded-prompts.ts`), and `show-email`
  (`src/cli/show-email.ts`), with every path of the flow, tested in
  `tests/database/recorded-prompts.test.ts` and `tests/cli/show-email.test.ts` against the real
  Postgres. Built on the proposals: the command's name; the list's line (when asked, the state,
  the start of the prompt, cut at 60 characters); runs that wrote no email shown with their saved
  answer; an unfinished run exiting 1. The step of a failed run, and a hello run's answer, are
  read from the run's checkpoints by the agent (`helloStoppedAt`, `helloAnswerOf` in
  `src/agent/hello.ts`), with a saver opened only to read, so the viewer writes nothing, not even
  the checkpointer's own set-up. Until a resume command exists, an unfinished run is told to use
  `test-model --resume`.
- 2026-12-23: Rewritten as a viewer and renamed from `plans/13-email-file.md`. The `.eml`
  file, its module and the `emails/` folder are dropped. Nothing built.
- 2026-12-23: Corrected against the brief: no email address and no subject line exist in what
  the tool asks, receives or writes, and every email is from Raphie.
- 2026-12-23: Plate written. Nothing built.
