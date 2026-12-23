---
name: uncle-bob
description: Clean-code review, after Robert C. Martin, of the source changed by a commit or a range: names, function size and arguments, comments, error handling, duplication, levels of abstraction, tests. Returns ranked findings with a concrete fix for each. Takes a commit, a range (from..to), or nothing (HEAD). Runs inside /push-chain before every push; run it by hand on any range.
argument-hint: "[commit | from..to]"
---

# /uncle-bob

This is the by-hand form, for any commit or range. Before each push, `/push-chain` runs the same
review once over everything being pushed and its documentation commit.

Argument: `$ARGUMENTS` (empty means `HEAD`).

## 1. Resolve the commits

```bash
git rev-list --reverse <arg>                 # a range, when <arg> contains ".."
git rev-parse --verify '<arg>^{commit}'      # a single commit
```

If git rejects the argument, say so and stop.

## 2. Drop commits with nothing to review

For each commit:

- `.claude/hooks/is-skippable-commit.sh <sha>` exits 0: skip it. It is a documentation commit.
- `.claude/hooks/has-source-changes.sh <sha>` exits 1: skip it. No source or tests changed.

If none remain, say "nothing to review in `<range>`" and stop.

## 3. Hand off

Start the `uncle-bob` subagent with the range as given and the remaining commits, oldest first,
each with its subject line. Wait for it.

## 4. Act on the findings

Relay the review to the owner in prose. Then:

- **Must fix** findings are fixed now, in a normal commit, test first where behaviour is touched,
  before any new work.
- **Should fix** findings are fixed in that commit if they are in code it touches; otherwise
  they are listed.
- **Consider** findings are reported only.
- **Stop after two rounds.** If the same finding returns after a fix, give the owner both
  versions and why the fix did not satisfy the review.
