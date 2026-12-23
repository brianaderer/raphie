---
name: test-boot
description: Tests the README's steps the way a newcomer will: a fresh clone in an empty folder, every install and run step followed exactly as written, then the project actually used. Reports success, or every point of friction with the change that would remove it. Takes an optional commit or branch (default HEAD) and "github" to clone from GitHub. Use before calling any work that affects starting the project finished, when /document-commit reports boot steps changed, and before the repository is shown to anyone.
argument-hint: "[ref] [github]"
---

# /test-boot

Arguments: `$ARGUMENTS`

## 1. Work out what to test

- **Ref**: the first argument that is not `github`; otherwise `HEAD`. Resolve it with
  `git rev-parse --verify '<ref>^{commit}'`. If git rejects it, say so and stop.
- **Source**: the local repository, unless `github` was given. GitHub holds only what has been
  pushed, and cloning a private repository uses this machine's login, which a newcomer would not
  have. Say so in the report when cloning from GitHub.
- **Uncommitted changes are not tested.** If `git status --porcelain` shows any, say that the
  test covers the commit and not the working folder.

## 2. The test folder must be ignored

`.boot-test/` must be listed in `.gitignore`. If it is not, stop and report that. A boot-test
folder is never committed.

## 3. Hand off

Start the `test-boot` subagent with the commit, the source, and a note of any uncommitted
changes. Wait for it.

## 4. Relay

Tell the owner in prose: success, or the step that failed, first; then each point of friction
with its fix. Do not apply the fixes as part of this skill. They are changes to code or to the
README, made in a normal commit.
