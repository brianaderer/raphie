---
name: plate
description: Write or update a plate, the one-per-feature plan in plans/, and keep the index and the decision log in step with it. Use before building any new feature, when the owner rules on an open question, when a build departs from its plan, and when documenting a feature that already exists.
---

# Plate

A plate records what the owner decided about one feature. It does not design the feature. The
standard is `AGENTS.md`, rule 5; this is the procedure.

## A new plate

1. Read `plans/00-index.md` and `plans/90-open-questions.md`. Check whether an existing plate
   already covers the feature; if one does, update it and stop here.
2. Take the next free number in the group the feature belongs to. Never reuse a number.
3. Copy `plans/TEMPLATE.md` to `plans/NN-<feature>.md`. The title keeps ` (DRAFT)`.
4. Fill each section only from what the owner has said, what the code does, and what has been
   measured. Anything the agent is suggesting is marked
   *(proposed)*.
5. Draw the flow with its failure paths. A diagram that shows only the working path is unfinished.
6. Every point the owner has not ruled on becomes a question in `plans/90-open-questions.md`
   with the next `OPEN-n`, written in full, and one line under **Open in this plan**.
7. Add the plate's row to `plans/00-index.md`, with ` (DRAFT)` in its link text.
8. Put the open questions to the owner inline, each restated whole with a recommendation
   (`AGENTS.md`, rule 1). Then wait. No code starts while a question that blocks it is open.

## When the owner rules

In one commit:

1. Move the row from Open to the top of Resolved, with the decision, stated as a plain sentence, and the
   date. Conversation is not quoted.
2. Add the entry to the top of the plate's **Decided** list and remove the line from **Open in
   this plan**.
3. If the ruling replaces an earlier decision, mark the earlier one *(superseded)* and leave it
   in place. Say in the new entry what it replaces.
4. Change the plate's other sections to match the ruling.

A ruling the owner gives without a question having been logged is recorded the same way, with `—`
as its ID.

## When the build departs from the plate

Update the plate in the same commit as the code, add a dated entry under **Decided** saying what
changed and why, and tell the owner that day. If the departure is a choice the owner has not
made, it is an open question, not a decision.

## The change log

Every change to a plate adds a dated entry, newest first, to its **Change log**: what changed and
why, in a sentence or two. Rulings go under **Decided**; the change log records what followed.
The push chain adds the entries for what was built and checks none is missing.

## Signing off

Only the owner removes ` (DRAFT)`. When they do, remove it from the title and from the index row
together.

## An existing feature

Document it as built, from the code and from runs, not from comments. Each gap between what it
does and what it should do is logged as an open question; one that needs no ruling is marked
*(gap, not an owner call)*.
