---
name: isolate-and-pin
description: Fix a defect with proof at every step. Open a worktree, make the defect happen, write a test that fails for the real reason, find the smallest change that fixes it, then prove each guarding test fails when the fix is undone. Use for any bug or regression once it is time to change code. Not for new features.
---

# Isolate and pin

The owner's standing instruction: "open a new worktree, exercise, write tests, isolate and pin",
and "don't bring it to our main worktree until it's rock solid."

The order matters. Each step taken out of order has, at some point, produced a wrong fix shipped
with confidence.

A **pin** is a test that holds a fix in place: it fails if the fix is removed.

## 0. Whose defect is it?

Ask this first. If the failure is in code this change owns, fix it. If it is in code that was
there before and is not part of the task, stop: diagnose it, report it, and do not change it
without the owner's word. A failing test is not permission to edit what it touches.

## 1. Worktree

```bash
git worktree list
git worktree add ../<repo>-<slug> -b fix/<slug>
```

Two things to confirm before any result from the worktree is believed:

- **The running process loads this worktree's code.** A shared virtual environment, an editable
  install or a linked dependency directory can point at the main checkout, so the file shows the
  edit and the process never runs it. Print the path the module was loaded from.
- **The change is in the tree being run.** Uncommitted edits do not cross worktrees. Search for
  the new symbol in the tree under test; a count of zero means the run measures nothing.

## 2. Make it happen

Reproduce the defect through the surface a person or caller uses. Then copy the evidence (logs,
output, generated files) somewhere the next run will not overwrite.

Diagnose from what the system recorded before reading source: the log holds the statement that
ran and the error it raised. Send test output to a file and read the file; results are near the
end and progress output breaks searches on a live stream.

If it cannot be reproduced, that is a finding. Record what was driven, as whom, and what was
seen, and add a test that would catch the defect if it returns.

## 3. Evidence

AGENTS.md rule 2 applies in full: VERIFIED or INFERRED on every claim, prose in the codebase is a
lead and not evidence, an empty search proves nothing by itself.

When a known good state exists, find what changed between it and now:

```bash
git log -S "<symbol>" --oneline     # every commit that added or removed this text
git log --stat -1 <sha>             # what that commit changed, not what its message says
```

A file identical to the main branch may never have been touched, or may have been changed and
changed back. The first command tells these apart.

If the cause is not yet known, stop here and run the `rotten-onion` skill.

## 4. A failing test before the fix

- It fails on the shipped symptom, for the real reason, before any source changes.
- It asserts what the product itself checks, not a stand-in that is easier to observe.
- **Write it one layer out from the fix.** A test that calls a helper by name is deleted in the
  same edit that deletes the helper. Drive the real entry point and assert on what comes out.
- Confirm the runner collects it and that no marker in that lane turns a failure into a pass.
- Cover every layer the change touches, not the cheapest one.

If the test will not fail for the reason predicted, the model of the bug is wrong. Go back to
step 2. Do not adjust the test until it fails.

## 5. Isolate, then pin

Find the smallest change that turns the test from failing to passing. Then prove each pin:

1. Apply the change the pin exists to catch: revert the fix, flip the guard, hard-code the value,
   remove the wiring. Choose the regression a real refactor would make, not one the test catches
   trivially.
2. Run the suite and watch the pin fail for that reason. Copy the failure text.
3. Restore, and confirm it passes.

One executed failure per pinned claim, at least. Report them as a table: the change made, which
pins failed, the assertion text. A pin that did not fail is a finding to fix now.

Two more checks:

- **What else reaches this branch?** A fix placed on a shared path applies to every value that
  arrives there. Pin those cases too, not only the one the fix was written for.
- **What must stay as it was?** Name the case that must keep its old behaviour, pin it, and prove
  that pin the same way by pushing the fix too far. A fix without this is an over-correction that
  production will find.

## 6. Prove and hand over

Passing tests are not proof. Run the original failing command again and show the symptom gone.
Run the full suite. Any error in a log from that run blocks the hand-over.

The hand-over contains: the symptom, the cause with its evidence, the change, the table from
step 5, what was driven again and how, and anything skipped. It says which of two claims is true:
the mechanism is understood and pinned by tests, or the path a person drives has been driven
again (AGENTS.md rule 7).

## Limits

- Never push. Never merge. Commit locally after each finished slice, staging files by name.
- No stash, rebase, amend or history rewrite without the owner's word.
- Reads of a server or remote are fine. Writes need permission.
- A fix that is within reach is implemented, not parked as a design question.
