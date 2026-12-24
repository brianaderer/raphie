---
name: smoke-it
description: Run the smoke suite on a live model against one commit and keep the result in performance/, pinned to that commit and the day, so the emails' scores are tracked over time. Use when the owner says "smoke it", after any change to the prompt, the guards or the email graph that should be measured, and at the end of a prompt review. Takes an optional commit (default HEAD), cases and passes.
---

# Smoke it

A smoke run that is read once and thrown away cannot be compared with the next one. This skill
measures one commit and commits the measurement (ruled 2026-12-23). The suite is
`plans/15-smoke-and-evals.md`; the record is `performance/` (`performance/README.md`).

It makes live model calls, which cost money. The owner typing `/smoke-it` is the word for one
run of it. An agent starts it on its own only where a skill or the owner's instruction says to.

## Steps

1. **Name the commit.** The run measures a commit, never a working tree. If anything that the
   program reads is uncommitted, stop and say what; do not smoke it. If the branch's worktree is
   in use by another agent, check the commit out in a worktree of its own
   (`git worktree add --detach <folder> <commit>`, then `npm ci`) and run there.

2. **Choose the cases and passes.** Unless the owner said otherwise, use the cases and the
   number of passes of the last rows in `performance/index.md`, so the new rows can be set
   beside them. Today that is `brief-operator,brief-payments` with 5 passes.

3. **One pass first, and read it** (`AGENTS.md`, rule 9, item 7):
   `npm run smoke -- --cases <one case> --passes 1`. Read the whole email. Read what the helper
   answered as well. If the program failed, the helper did not answer as the case intends, or
   the email is plainly wrong, stop and report; a batch would only repeat it.

4. **Run the suite:** `npm run smoke -- --cases <cases> --passes <n>`. It needs the key, a
   spending limit and prices (`README.md`, the smoke suite's section). Load the key inside the
   command; never print it or the environment.

5. **Keep the run.**
   - Copy the run's folder (`report.md` and `results.json`) to
     `performance/runs/<time the run started>-<short commit>/`.
   - Confirm `results.json` names the commit from step 1. If it does not, the run measured
     something else: do not keep it.
   - Confirm what the helper answered on every pass, from `results.json`. If the helper
     failed where the case did not intend it to, the run measured the failure path: do not
     keep it, and report that instead.
   - Confirm the copied files hold no secret before staging them.
   - Add one row per case to the table in `performance/index.md`, at the bottom, with the same
     columns as the rows above, and a section under "The runs": the date, the commit, what
     changed since the entry before it, and the calls and tokens.
   - Do not keep the one pass from step 3.

6. **Compare:** `npm run smoke:compare -- performance/runs/<last kept> performance/runs/<new>`.

7. **Commit** the new folder and `performance/index.md`, staged by name, in one commit that
   changes nothing else. Local only; nothing is pushed (`AGENTS.md`, rule 6).

8. **Report to the owner:** the commit measured and the commit that keeps the run; a table of
   the last kept run beside the new one for every case, including each figure that got worse;
   the closing sentences or other text the change was aimed at, quoted; the calls and tokens.
   Dollar figures come from a guessed price and are not reported as costs. Never say the
   result is good: give the figures and the path of the report (`AGENTS.md`, rule 7).

## What it does not do

- It does not record the end-to-end cases again. A prompt change makes those recordings stale;
  that is a separate step on the owner's word (`plans/16-end-to-end-tests.md`).
- It does not change the prompt, the plans or the code.
- Five passes show a large change. They do not support reading a small difference between two
  medians, and the report says so when the differences are small.
