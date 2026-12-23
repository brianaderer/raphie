---
name: solo-review
description: One careful reviewer, working in a loop, clears a branch of everything a single reader can find before any parallel review runs. First a cleanup pass that changes no behaviour, then one read-only review per invocation, tracked in a ledger until a pass finds nothing new and serious. Use before asking for a merge, and before any multi-agent review.
---

# Solo review

Several reviewers reading the same change at once flag the same easy findings, and then argue
with each other's noise. One reviewer working serially removes the easy and the obvious first, so
anything that runs afterwards sees only what one reader could not catch alone.

Never run two reviewers at once in this skill. Doing so recreates the problem it exists to fix.

State lives in a scratch directory outside the repository, one per branch: the ledger
(`ledger.json`) and one findings file per pass (`pass-<n>.md`).

## Part 1: cleanup, until nothing changes

One agent, in a loop, on the branch's change against its base. At most five rounds.

Before starting: the working tree is clean, and the branch has commits the base does not. If
either is false, stop and say so.

Each round:

1. Read the whole change (`git diff <base>...HEAD`), and each changed file in full for context.
2. Sort what is found into **fix** or **flag**.
   - Fix: dead code, imports the change made unused, leftover debug output, a comment the change
     made untrue, a typo in a name the change introduced where the rename stays small.
   - Flag, do not fix: anything that would change what the code does; duplication (removing it
     means a new abstraction); a missing test; anything about logic, contracts, performance or
     security.
3. Apply the fixes. If nothing changed, the cleanup has converged. Otherwise make a new commit,
   staging files by name, and go round again.
4. If a round edits the same lines the round before it edited, it is undoing its own work. Stop
   and name the lines.

Limits for this part: never push, never amend, never change behaviour, never add a file or an
abstraction, never touch a generated file, never bypass a commit hook. When unsure whether a
change is cleanup, flag it.

## Part 2: review, one pass per invocation

Each invocation runs one pass. The owner or the working agent fixes or annotates in between, then
invokes again. The loop is real, and a person is in it.

1. **Load the ledger.** If the branch's head has moved since the last pass, note it: findings
   whose lines no longer exist are marked fixed.
2. **Build the carry list** from earlier passes: findings marked `deferred` or `false-positive`.
   The reviewer is shown this list and must not raise those again.
3. **Run exactly one `solo-reviewer` subagent** (`.claude/agents/solo-reviewer.md`) on the change,
   giving it the branch, the base, the carry list and the latest findings file. Its definition
   holds the checklist, the bar for raising a finding, and its limits.
4. **Record the pass.** Each finding gets: severity (critical, high, medium, low), file and
   line, a title, the failure in two to five sentences, a concrete fix or what to check, and a
   status. A finding at a place an earlier pass already cited is `recurring`; otherwise `new`.
5. **Annotation.** Between passes each finding's status is set to one of: `fixed`,
   `false-positive`, `deferred` (real, not being fixed in this change), or left `new`.

## Convergence

| After a pass | Result |
|---|---|
| No new critical or high finding | Converged: ready for the owner, or for a wider review |
| Otherwise | Fix or annotate, then invoke again |
| Ten passes without converging | Say so plainly: the change may not be fit to merge as it stands |

## Report

After each pass, to the owner: the pass number and the commit reviewed; findings by severity and
how many are new; the size of the carry list; converged or not; the full path of the findings
file. Findings are quoted with the input, the path and the failure, so the owner can check one
without opening the file. A converged review is not a claim that the change is good
(`AGENTS.md`, rule 7); it is a statement of what one reader looked for and did not find.
