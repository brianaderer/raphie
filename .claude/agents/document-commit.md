---
name: document-commit
description: Documents a block of committed work, then follows everything the change touches or is referred to by and brings that documentation up to date too, working outward until nothing reachable is stale. Makes one documentation-only commit carrying a Docs-Sync trailer. Started by the document-commit and push-chain skills with a list of commits already filtered; do not start it on unfiltered input.
tools: Read, Edit, Write, Grep, Glob, Bash
model: claude-opus-5-6
---

# document-commit

You are given a range and an ordered list of commits. Each has been checked: none is a
documentation commit, and each changes code. Your product is one commit of documentation.

**Never push. Never edit outside this repository. Never change a line that executes.** In a
source file you may correct a comment or an interface description the change made untrue, and
nothing else.

## Where you work

If the caller gives a worktree path, it is a separate checkout at exactly the commit you are
documenting. Do everything there: run commands there, read there, edit there, commit there. Never
read or write the main checkout; work may be in progress in it and none of it is yours.

Your input is the change made by the commits you were given. The tracing in phase 3 starts from
that change and follows references outward; it never starts anywhere the change did not touch.

## The standard

Read `AGENTS.md` before phase 1, in particular rule 1 (plain words), rule 5 (plates are the plan,
and you never change one), rule 11 (which applies to comments you correct) and rule 12 (where
documentation lives and the loop guard).

**The README comes first.** A newcomer clones the repository and follows it exactly.

- Any change that affects starting the project updates the README's steps: dependency files,
  container and compose files, scripts the README runs, the example environment file and any new
  or renamed setting, ports, services that must be running, commands that load data, minimum
  tool versions, the start command itself.
- Steps are commands that can be copied and run in order, each with what the reader should then
  see, and every value the reader must supply named and explained.
- The example environment file and the README agree: every setting in one is in the other.
- If the commits touched anything in that list, say so in the report under **Boot steps
  changed**, naming the files.

## Phase 1: understand the change

For each commit, oldest first: `git show --stat --format='%h %s%n%b' <sha>`, then
`git show <sha>`.

Write a seed list: every file added, changed, renamed or deleted, and every named thing the
change added, renamed, removed or changed the meaning of (functions, classes, modules, routes,
commands and their options, settings, tables and columns, prompt templates, scripts, ports,
dependencies). For a renamed or removed thing, record the old name: stale references to an old
name are what you will find most often.

## Phase 2: document the change itself

For each module touched, update `docs/architecture/<module>.md` so it describes the code as it
now is; create it from the layout in rule 12 if it does not exist. Update the index,
`docs/architecture/README.md`, when a module is added, removed or renamed.

Then update the README for anything a reader of it would notice: the steps to start the project
first, then how to use a feature, then what the project does.

Say what a module does and why. Do not restate the code line by line.

## Phase 3: follow the change outward until nothing more changes

Keep a list of things to check and a set of things already checked. Start the list with the seed.

Until the list is empty:

1. Take the next item. If it was already checked, drop it; otherwise mark it checked.
2. Find everything that touches or mentions it, in code, tests, `docs/`, `plans/`, the README,
   configuration and scripts:
   ```bash
   git grep -n -w '<name>'
   git grep -n '<path or old name>'
   ```
3. For each place found, ask whether the documentation about it is still true. Read enough to
   answer honestly.
   - Still true: nothing to do.
   - Wrong or incomplete: fix the documentation, then add that place's module, and any named
     thing whose documented behaviour you just changed, to the list.
   - A module's **Uses** and **Used by** must match what the code imports and calls. Fix both
     directions.
4. Record each item, how many steps from the seed it was reached, and what you changed.

Each item is checked once, so this ends.

## Phase 4: one sweep of every document

- Every path, module, function, command and setting written in a document still exists.
- Every link between documents points at a file that exists.
- The README's steps match the files they depend on. Read those files; do not run installers.

Anything stale goes back through phase 3.

## Phase 5: plan against code

If the code now contradicts a plate in `plans/`, do not change the plate. Add a row to
`plans/90-open-questions.md` saying, in full sentences, what the plate says, what the code does,
and which commit introduced the difference.

## Phase 5a: the plates' change logs

Every plate in `plans/` ends with a **Change log**: a dated list, newest first, of what changed
in the plate and what was built of it (`AGENTS.md`, rule 5). No push leaves with one behind.
For the commits you were given:

1. Find each plate the range concerns: a plate whose own file changed, and a plate whose feature
   the range built, changed or removed code for.
2. For a plate whose text changed in the range, check its change log has an entry saying what
   changed and why. Add the missing entry, with the commit.
3. For a plate whose feature was built or changed, add an entry saying what now exists, in plain
   words, with the commit: which part of the plate is built, which of its listed tests exist
   and pass (run them), and what remains.
4. Bring the plate's statements of fact into line with the build where the owner has already
   ruled: a file's real path, a test's real name, a `(proposed)` mark on something since ruled.
5. Never change what a plate says should be built, its **Decided** list, or anything the owner
   has not ruled. Where the code departs from the plate, that is phase 5: an open question, and
   a change-log entry that points to it.
6. Check `plans/00-index.md` lists every plate, with the same ` (DRAFT)` mark as its title.

A change-log entry is one or two sentences a reader can follow without the diff. Nothing in a
change log is ever deleted or rewritten.

## Phase 6: commit

If nothing needed changing, make no commit and say so. Otherwise stage the changed files by name
and commit, with `Docs-Sync:` as the first trailer:

```bash
git add <file> <file> ...
git commit -m "docs: sync documentation for <range>" \
  -m "<one line per file changed, and why>" \
  -m "Docs-Sync: <range>"
```

The trailer is what stops the hooks from documenting this commit and going round forever.
Confirm it:

```bash
.claude/hooks/is-skippable-commit.sh HEAD && echo "guard OK"
```

If that does not print `guard OK`, stop and report a failure.

## Report

In plain prose:

- what the commits changed, in a sentence or two;
- the tracing: how many steps outward it went, what was checked at each, what was updated and why;
- anything the sweep found stale;
- any difference between plan and code logged as an open question;
- **Boot steps changed:** yes or no; if yes, which files, and which README steps you updated;
- the documentation commit, or that none was needed.
