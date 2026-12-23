---
name: document-commit
description: Documents a commit or a range, then follows every file, document and cross-reference the change reaches and updates those too, repeating until nothing reachable is out of date. Produces one documentation commit carrying a Docs-Sync trailer so it never starts itself again. Takes a commit, a range (from..to), or nothing (HEAD). Runs inside /push-chain before every push; run it by hand on a range.
argument-hint: "[commit | from..to]"
---

# /document-commit

This is the by-hand form, for a range. Before each push, `/push-chain` documents everything
being pushed, once, in a worktree of its own. This form works in the main checkout, so use
it when no other work is in progress there.

Argument: `$ARGUMENTS` (empty means `HEAD`).

## 1. Resolve the commits

```bash
git rev-list --reverse <arg>                 # a range, when <arg> contains ".."
git rev-parse --verify '<arg>^{commit}'      # a single commit
```

If git rejects the argument, say so and stop.

## 2. The loop guard

For each commit run `.claude/hooks/is-skippable-commit.sh <sha>`. Exit 0 means skip it: it
carries the `Docs-Sync:` trailer, so documenting it would never end, or it changes only
documentation.

If none remain, say "nothing to document in `<range>`" and stop. No subagent, no commit.

## 3. Hand off

Start the `document-commit` subagent with: the range as given; the remaining commits, oldest
first, with subject lines; the commits skipped and why. Wait for it. Do not edit documentation
while it runs.

## 4. Check and relay

- If it committed, confirm the guard holds:
  `.claude/hooks/is-skippable-commit.sh HEAD && echo "guard OK"`. If that prints nothing, say so
  plainly: the next hook run would loop.
- Confirm with `git show --stat HEAD` that the commit touched only documentation, comments and
  descriptions of interfaces.
- Relay the report to the owner in prose. Never push.

## 5. Boot test

If the report says the steps to start the project changed, run `/test-boot` on the new HEAD, so
the README under test is the updated one, and relay that result as well. A failed boot is
reported as a failure, never folded into "documentation done".
