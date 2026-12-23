---
name: push-chain
description: The chain that runs once before a push. Over every commit about to be pushed, in a worktree of its own, it writes one documentation commit for the whole range, lands it on the current branch without touching other work, runs one clean-code review of the range and that documentation commit, then records the result so the push is let through. Takes a range (default: the current branch's commits that no remote has). Run it when a push is refused, or before asking the owner to push.
argument-hint: "[from..to]"
---

# /push-chain

One documentation commit and one review per push, however many commits the push holds
(`AGENTS.md`, rule 12). It replaced a chain that ran after every commit and produced a
documentation commit, and often a fix commit, for each one.

**Why it works in a worktree.** Other work may be under way in the main checkout: edits not yet
committed, files staged. The chain must see only the commits being pushed.

## 1. Work out the commits

Argument: `$ARGUMENTS`. If it is empty, use the current branch's commits that are not yet pushed:

```bash
.claude/hooks/unreviewed-commits.sh '@{upstream}..HEAD'    # the branch has an upstream
.claude/hooks/unreviewed-commits.sh HEAD --not --remotes   # it does not
```

With an argument, pass it in place of the range. The script prints, oldest first, the commits
that change more than documentation and have not been through the chain. Call the list
`<commits>` and the newest of them `<tip>`.

If it prints nothing, say "nothing to document or review" and stop: the push may go.

The working tree must be clean of changes to documentation files the chain may touch; if
`git status --porcelain -- docs README.md` shows any, say so and stop.

## 2. Open the worktree

```bash
WT=$(.claude/hooks/chain-worktree.sh create <tip>)
```

## 3. Document the range, once

Start the `document-commit` subagent with the worktree path `$WT` and `<commits>`, each with its
subject line. Its work includes bringing each plate the range concerns up to date and adding a
dated entry to that plate's change log (`AGENTS.md`, rule 5). Wait for it. From its report take: whether it committed (call that commit
`<docs>`), and whether the steps to start the project changed.

## 4. Land the documentation commit

Only if the subagent committed:

```bash
.claude/hooks/chain-worktree.sh land <tip> <docs>
```

- It prints the landed commit: the documentation is on the current branch, holding only its own
  files and keeping its `Docs-Sync` trailer. Nothing else staged or edited was touched.
- Exit 3: those documentation files have local edits in the main checkout, so the commit was
  left on the branch `docs-sync/<tip>`. Say so plainly and stop here, without step 8. The owner
  merges it once those edits are committed, and the chain is run again.
- Exit 4: the documentation commit changes no files, so nothing was landed. Say so, and carry on
  as if the subagent had not committed: there is no `<docs>` in the steps below.

## 5. Review the range, once

Of `<commits>` and `<docs>`, keep those for which `.claude/hooks/has-source-changes.sh <sha>`
exits 0. If any remain, start the `uncle-bob` subagent with the worktree `$WT` and those commits,
oldest first. The documentation commit is included because it may have corrected a comment, and
comments are reviewed. If none remain, skip the review and say so.

**Check the range against the brief**, in the same step and started together with the review:
if any commit remained, start the `brief-check` subagent with the worktree `$WT` and those
commits. It checks the code against every direct instruction in `docs/challenge-brief.md`,
using the checklist `docs/challenge-criteria.md`. A row it reports as broken is a must-fix
finding, handled in step 8 with the review's. A row not yet built holds nothing back, unless
the owner has said this push is the submission: then every such row is reported to the owner
before the push is recorded.

## 6. Close the worktree

```bash
.claude/hooks/chain-worktree.sh remove "$WT"
```

## 7. Boot test

If step 3 reported that the steps to start the project changed, run `/test-boot` on the current
HEAD.

## 8. Act on the findings, then record

- **No must-fix finding, and the boot test (if run) passed:** record the result, which is what
  lets the push through:

  ```bash
  .claude/hooks/mark-reviewed.sh HEAD
  ```

- **Must-fix findings:** nothing may be pushed yet.
  1. Record the range just examined, so the second round looks only at the fix:
     `.claude/hooks/mark-reviewed.sh <the landed documentation commit, or <tip> if there is none>`.
  2. Fix every must-fix finding in **one** commit, test first where behaviour is touched,
     together with any should-fix finding in code that commit touches.
  3. Run the chain again. That fix commit is not recorded, so the push stays refused until the
     second round ends clean.
- **Stop after two rounds.** If the same finding returns, do not go round again and do not
  record it as reviewed. Give the owner both versions and why the fix did not satisfy the
  review. The owner decides whether to push.

## 9. Report

Tell the owner, in prose: which commits were covered, what was documented and the landed commit,
the review's findings by severity and what was done about each, the boot test's result if it ran,
and whether the push may now go. Never push from this skill. The push itself waits for the
owner's word (`AGENTS.md`, rule 6).
