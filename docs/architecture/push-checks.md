# Push checks

[← Architecture index](README.md)

## Purpose

`AGENTS.md`, rule 12, says code is documented and reviewed once before it is pushed. The work of
documenting and reviewing is done by an agent following the `push-chain` skill. This module is
the part that does not need a model:

- it lets an agent mark its own finished branch as ready, and refuses the mark while the project's
  own checks do not pass on that branch;
- it lists which local branches the chain may gather into one push, and why the others are left;
- it decides which commits still need that work;
- it refuses a push that holds any of them, whoever makes it, in a clone where git's own hook is
  turned on;
- in the same hook, it refuses a push when the project's own checks (`npm run check`) fail;
- it tells an agent session, as it starts, when that hook is not turned on or cannot run;
- it gives the chain a separate checkout to work in, and moves the chain's documentation commit
  back onto the branch without disturbing anything else in progress;
- it records which commits the chain has examined, which is what lets the push through.

None of these scripts starts a model or pushes anything. When the owner types `/push-chain`, the
agent following the skill does the merging, the building, the pushes and the watching on GitHub,
with ordinary `git` and `gh` commands: it pushes the release branch under its own name first, and
moves `main` once that branch's run on GitHub is green, or when the pushed tree has no workflow to
run. When an agent starts the skill, it only documents, reviews and records (`AGENTS.md`, rules 6
and 12).

## Public interface

All paths are from the repository root. Every script takes a commit as an optional argument and
uses `HEAD` when none is given, unless noted.

| Script | Call | Result |
|---|---|---|
| `.claude/hooks/changed-files.sh` | `changed-files.sh [<commit>]` | Prints the paths the commit changed, one per line; a renamed file gives both its old path and its new one. Exit 2 if the commit does not exist; git's own exit code if git fails. |
| `.claude/hooks/has-source-changes.sh` | `has-source-changes.sh [<commit>]` | Exit 0 if the commit changes source code or tests, exit 1 if not. On error, exit 2, or git's own exit code if git fails. Prints nothing on success. |
| `.claude/hooks/is-skippable-commit.sh` | `is-skippable-commit.sh [<commit>]` | Exit 0 if the commit needs no documentation and no review, exit 1 if it does. On error, exit 2, or git's own exit code if git fails. Prints nothing on success. |
| `.claude/hooks/mark-ready.sh` | `mark-ready.sh [<branch>]` | Takes a branch, the current one when none is given. Records that branch's newest commit as ready to be gathered, and prints the branch and the commit's short hash. If the branch holds a `package.json`, it first runs `npm run check` in the worktree that has the branch checked out; what the checks print goes to standard error. Exit 1, with the reason and no mark, when the branch is refused (see below). Exit 2, with a message, if there is no such branch or, with none given, no branch is checked out; if git cannot list the worktrees; or if git cannot write the mark, after git's own message. |
| `.claude/hooks/worktree-of-branch.sh` | `worktree-of-branch.sh <branch>` | Prints the path of the worktree that has the branch checked out, or nothing when none has. Exit 2 with a usage line unless it is given exactly one argument; git's own exit code if git cannot list the worktrees, so that a failed listing is not read as "no worktree". |
| `.claude/hooks/finished-branches.sh` | `finished-branches.sh [<base>]` | Takes a branch to compare with, `main` when none is given. Prints one line, separated by tabs, per local branch that holds commits the base does not: `ready`, the branch and its number of new commits; or `held`, the branch and why it is left out. Prints nothing when no branch is ahead. Exit 2, with a message, if the base does not exist or if git cannot list the branches or count a branch's new commits; lines printed before the failure are then not the whole list. If git cannot list the worktrees, the marked branches are held instead. Merges and changes nothing. |
| `.claude/hooks/unreviewed-commits.sh` | `unreviewed-commits.sh <from>..<to>` or `unreviewed-commits.sh <tip> --not --remotes` | Prints the short hashes of the commits that still need the chain, oldest first. Prints nothing when the push may go. Exit 2 on error or with no arguments. |
| `.claude/hooks/mark-reviewed.sh` | `mark-reviewed.sh [<commit>]` | Records the commit as reviewed and prints its short hash. Exit 2 if the commit does not exist. |
| `.claude/hooks/chain-worktree.sh` | `chain-worktree.sh create <commit>` | Makes a new checkout at that commit and prints its path. |
| | `chain-worktree.sh land <base> <docs>` | Puts the documentation commit `<docs>`, which was made on top of `<base>`, onto the current branch and prints the new commit's short hash. Exit 3 if it could not, in which case the commit is kept on a branch (see below). Exit 4 if `<docs>` changes no files; nothing is landed. |
| | `chain-worktree.sh remove <path>` | Deletes the checkout. |
| | any other call, or one with an argument missing | Prints a usage line and exits 2. |
| `.githooks/pre-push` | Run by git before a push, once the clone is set up for it. | Exit 1 with the list of commits when the push holds unreviewed commits; exit 1 with a message when a tag being pushed does not name a commit; exit 1 with the failing output when `npm run check` fails, or with a message when `node_modules/` is missing; exit 2 with the checker's message when the check itself fails; exit 0 otherwise. Any of these failures makes git abandon the push. |
| `.claude/hooks/push-gate-status.sh` | Run by Claude Code when an agent session starts. Takes no arguments. | Prints what is wrong, and what to do about it, when `.githooks/pre-push` is not turned on in this clone, is missing from this checkout or is not executable; prints nothing when none of these is so. Always exits 0, so it never stops a session from starting. |
| `tests/hooks/test_push_checks.sh` | `tests/hooks/test_push_checks.sh` | Runs the tests for all of the above. Prints one `ok` or `FAIL` line per check, then `all tests passed` (exit 0) or a count of failures (exit 1). |

An error always has its own exit code, so that a caller cannot read "the commit does not exist"
as "no" or as "nothing to review".

## How it works

**Which branches may be gathered.** `finished-branches.sh` goes through the local branches and
passes over those with nothing new. For each of the rest, `reason_to_hold` gives the first reason
that applies, and a branch with no reason is `ready`:

1. its name starts with `local/`: such a branch never leaves the machine;
2. its name starts with `release/`: an earlier run of the chain made it;
3. no agent has marked it ready;
4. it has moved since it was marked: the mark names a commit that is no longer the branch's newest.
   The reason gives the marked commit;
5. git cannot list the worktrees, so whether one has the branch checked out, and what is in it, is
   not known;
6. git cannot read its worktree, for instance because the folder was deleted without
   `git worktree remove`, after which git still lists it, or because the folder has lost its `.git`
   file, without which git would answer for the checkout around it. The reason names the folder;
7. its worktree has uncommitted work, files git does not track included;
8. its worktree has a folder under `.chain-worktrees/`, so a push chain is open there. A folder
   left behind by a chain that stopped halfway holds the branch too, until it is removed.

Reasons 6 to 8 apply only when a worktree has the branch checked out. With no worktree on the
branch, the mark alone decides, and a branch marked at its newest commit is `ready`. A worktree in
the middle of a rebase counts as having no branch checked out, so uncommitted work there does not
hold the branch. The worktree is looked up by `worktree-of-branch.sh`, which `mark-ready.sh` uses too,
so both scripts mean the same worktree.

**Marking a branch ready.** The script cannot tell finished work from idle work by looking at files,
so it does not try. The agent that did the work says so, by running `mark-ready.sh` once the work is
committed. The script writes a git reference, `refs/chain/ready/<branch>`, that points at the branch's
newest commit. A later commit does not move the mark, so the branch is held until it is marked again.
Nothing in the script checks who runs it. That an agent marks only its own branch is a rule
(`AGENTS.md`, rule 12). After a confirmed release the agent following the `push-chain` skill removes
the marks of the branches it gathered.

**What must pass before the mark.** A branch that fails its own checks would only stop the release that
gathered it, so the script runs them itself. When the branch's newest commit holds a `package.json`,
`require_the_projects_checks_to_pass` goes through these in order and refuses with exit 1 at the first
that applies:

1. no worktree has the branch checked out, so there is nowhere to run the checks;
2. that worktree has uncommitted work, files git does not track included, so the checks would not be of
   the commit being marked;
3. it has no `node_modules/`; the message says to run `npm install`. As in the push hook, whether what
   is installed is current is not checked;
4. `npm run check` fails there.

A refusal writes no mark. A mark the branch already had is left as it was. A branch with no
`package.json` is marked without any of this. `finished-branches.sh` does not run the checks again: it
relies on the mark.

A mark outlives its branch when the branch is deleted without a release. Git cannot keep a reference
named `topic` beside one named `topic/part`, so an old mark for a deleted branch `topic` stops
`topic/part` from being marked. The script then exits 2. Git's own message, which names what is in the
way, is shown first, and then the script says that an old mark may be the cause and gives the command
that lists the marks. It removes none itself.

Branches are listed and counted by their full reference, so a tag that shares a branch's name does
not change the answer.

A worktree git cannot read holds only its own branch, and the rest are still listed. A branch
whose commits git cannot count stops the whole listing with exit 2.

**Which commits are skipped.** `is-skippable-commit.sh` is the one place that answers "does this
commit need documenting and reviewing?". A commit is skipped when its message carries a
`Docs-Sync:` trailer, or when every file it changes is under `docs/` or `plans/` or has a name
ending in `.md`. The trailer is checked first, so a documentation commit is skipped even if it
corrected a comment in a source file. This is what stops the chain from documenting its own
documentation commit and going round forever. It also means the trailer makes any commit
skippable, code included, which is why `AGENTS.md`, rule 12, says the trailer is never added by
hand. A commit that does not exist is reported by name and ends in exit 2. So does a failure of
the search that sorts documentation from other files: only a search that ran and found nothing
else counts as "only documentation".

**Which commits get a code review.** `has-source-changes.sh` is a narrower question, used to
decide whether a commit is worth a clean-code review. It says yes when a changed file ends in one
of `.py .ts .tsx .js .jsx .mjs .cjs .go .rs .java .kt .rb .sql .sh`, or sits in a `.githooks/`
folder (git hook scripts have no extension). A commit that changes only a JSON file, for example,
needs the chain but gets no code review.

**What a commit changed.** Both checks get their list of files from `changed-files.sh`. For an
ordinary commit, including the first commit of a repository, it lists the files that commit
changed. A renamed file is listed under both its old path and its new one, so moving code into
`docs/` still counts as changing code. For a merge, which is a commit that has a second parent
(`is_merge_commit`), it lists two things together, each path once:

- what differs from the first parent, which is what the merged branch brought in;
- what differs from the merge git would have made by itself, which is what the person merging
  changed by hand. This catches a merge that threw the other branch's work away: such a merge is
  identical to its first parent, so the first comparison alone would list nothing and the merge
  would pass as documentation.

The second comparison uses `git show --remerge-diff`, which first appeared in git 2.36. With an
older git the script fails on any merge, so a push that needs a merge checked is refused with
git's error; it is not let through. Git cannot make this comparison for a merge of more than two
branches at once, and prints a warning in place of paths. The warning is read as one more path
that is not documentation, so such a merge always needs the chain, unless it carries the trailer.

**What is still unreviewed.** `unreviewed-commits.sh` hands its arguments to `git rev-list`, after
first excluding every commit recorded as reviewed. Excluding a commit in `git rev-list` also
excludes everything before it, so recording the newest commit of a range covers the whole range.
Each commit left is put to `is-skippable-commit.sh`, and those that are not skippable are printed.
When git cannot list the commits, git's own message is shown, followed by one line from the
script, and it exits 2.

**The record.** `mark-reviewed.sh` writes a git reference named
`refs/chain/reviewed/<full commit hash>` that points at the commit. It lives only in the local
clone: git does not send references under `refs/chain/` on an ordinary push, so each clone keeps
its own record. Nothing checks who runs the script. The rule that only the push chain runs it is in
`AGENTS.md`, rule 12, and is kept by agents following that rule. The chain runs it at the end of each
round of its review. After a clean round it records the newest commit, which lets the push through.
After a round that found something that must be fixed it records the commits just examined, so that
the next round looks only at the fix. The fix itself is not recorded, so the push stays refused.

**Refusing a push.** `.githooks/pre-push` is an ordinary git hook, and the only thing that holds a
push back. Git runs it on every push made from a clone where it is turned on, whether a person or
an agent typed the command, and gives it one line per branch or tag being pushed: its local name,
the local commit and the commit the remote has now. So the hook never has to work out whether a
command is a push, or which commits it carries. For each line `unreviewed_commits_for_ref` lists
the commits that still need the chain:

- a branch being deleted has none;
- a tag that names a file or a folder instead of a commit is refused at once, with a message naming
  the tag and exit 1 (`refuse_what_names_no_commit`). No commit can be listed for it, so without
  this it would look as if there were nothing to review;
- for a branch the remote already has, the commits between the remote's commit and the local one;
- for a new branch, or when the remote's commit is not in this clone because it was never
  fetched, everything on the local commit that no branch of that remote has.

If anything is listed across all branches and tags, `refuse_push` prints the commits and how to
proceed, and exits 1, which makes git abandon the push. What it suggests is
`/push-chain <remote>/main..HEAD`, with the name of the remote being pushed to: the form of the chain
that reviews and records and pushes nothing. It says that `/push-chain` alone is the owner's release.
If the checker itself fails, the hook ends
with the checker's message and exit 2, which also abandons the push. This check is skipped only
when `SKIP_PUSH_CHAIN` is exactly `1`; any other value is ignored.

**The project's own checks.** When no commit is held back, the hook runs `npm run check` in the root
of the checkout: the linter, the type check, the tests and the build. Its output is shown, on
standard error. If it fails, `refuse_for_the_project` says so and exits 1. Four things to know:

- It checks the files as they are in the working folder, which may hold uncommitted changes, and not
  the commits being pushed. The workflow on GitHub checks the commits.
- With no `node_modules/` it refuses and says to run `npm install`. It does not check that what is
  installed is current.
- `SKIP_PUSH_CHAIN=1` does not skip it.
- It does not run when the push only deletes branches, or in a repository with no `package.json`.

**The same checks on GitHub.** `.github/workflows/checks.yml` runs on every push to GitHub and every
pull request, on a clean machine with the Node version in `.nvmrc`. It installs with `npm ci`, then
runs the linter, the type check, the tests and the build as one step each, so that a failure names
its part, and last `tests/run-all.sh`. It needs no secret and may only read the repository.

**Saying when the gate is off.** Git runs the hook only in a clone where it has been turned on, and
only when the hook file is there and can be run. A fresh clone starts with it off.
`.claude/settings.json` therefore tells Claude Code to run `push-gate-status.sh` whenever an agent
session starts. The script checks three things in order and reports the first that is wrong:

1. git's `core.hooksPath` setting is `.githooks`. If it is unset or anything else, the notice gives
   the command that turns the hook on and says that only the owner runs it. The text of the
   setting is compared, so the same folder written as a full path also gets the notice.
2. `.githooks/pre-push` exists in this checkout. A branch started before the hook was added does
   not have it, even in a clone where the setting is right.
3. That file is executable. If not, the notice gives the `chmod` command that fixes it.

Each notice says that a push would not be checked and that the owner must be told before anything
is pushed. When all three hold, nothing is printed. The notice stops nothing: until the fault is
put right, a push from there is not checked, in an agent session or out of one.

**The chain's own checkout.** The chain must see only the commits being pushed, while other work
may be half done in the checkout it was started from. `chain-worktree.sh create` makes a git worktree at the
given commit, with no branch, under `.chain-worktrees/<short hash>-<process id>`. The script
moves to the root of the checkout it was started in before it does anything, so every git call in
it works from there.

**Landing the documentation commit.** The documentation commit is made in that checkout, on top
of the newest commit being pushed. Meanwhile the branch may have moved on and files may be staged
in the checkout the chain was started from (called the starting checkout below; in a run the
owner typed, it is the release branch's worktree).
`chain-worktree.sh land` therefore does not merge. It:

1. lists the files the documentation commit changed, and exits 4 if there are none;
2. if any of them has an uncommitted change in the starting checkout, however many do, keeps the
   documentation commit on a branch named `docs-sync/<short hash of base>`, prints `parked: <branch>` and exits 3;
3. otherwise applies the documentation commit's changes to those files in the starting checkout and
   commits only those files, with the original message, so the `Docs-Sync:` trailer is kept.

Files staged for other work stay staged and are not part of the new commit.

**The chain's fast mode.** The owner asks for it with `/push-chain --fast`, or in the message that
carries `/push-chain`. It is a set of instructions in `.claude/skills/push-chain/SKILL.md`: no script
here knows of it, and none behaves differently under it. Every stage still runs. What changes:

- the documentation, the clean-code review and the brief check each run once, together, with no
  second pass;
- only a critical finding holds the release. The skill lists what counts: a leaked secret, lost user
  data, the product broken on an ordinary path, a breach of the rules for text a model reads, a
  stand-in answering unannounced, or a test that cannot fail guarding one of these. It is fixed in one
  commit, test first, which the reviewer reads once more; a second critical finding in the fix stops
  the run and goes to the owner;
- the boot test runs once, from GitHub after `main` has moved;
- reviewers and boot tests make no copy of the project and install nothing.

It never skips the build and tests of the gathered branches, `.githooks/pre-push`, the run on GitHub
before `main` moves, or the rule that a branch with a held-back commit is not gathered.

**The laundry list.** In either mode, a finding that does not hold a release becomes one sentence in
`README.md`, under "Known gaps", added in a documentation-only commit before the push. After the
release, whoever ran the chain hands the list to subagents in one batch, grouped so that no two edit
the same files. Each works on its own branch, marks it ready and does not push. The next release
gathers those branches and removes the items they closed. An item that needs the owner's choice is
also logged in `plans/90-open-questions.md` and stays on the list; one whose fix needs a paid model
call stays with that reason beside it.

**The tests.** `tests/hooks/test_push_checks.sh` builds throwaway git repositories under
`.test-tmp/` in the repository, with a bare repository standing in for the remote, and removes
them when it ends, along with `.test-tmp/` itself when nothing else is in it. It needs no
network. Each test function builds the repositories it needs, so one failure does not cause
another, and every function named `test_*` is run without being listed. It covers each script
above, including the real `git push` being refused by `.githooks/pre-push`, the project's checks
passing, failing, not installed, and not skipped by the owner's skip, and the notice given
when that hook is off, missing or not executable, or the setting points elsewhere. Every
reason for holding a branch has a test, and so has every reason for refusing a mark. `AGENTS.md`, rule 12, requires the file to pass after any
change to `.claude/hooks/` or `.githooks/`.
`tests/run-all.sh` runs it together with the tests of the other modules.

**Plates merge without conflict.** `.gitattributes` gives `plans/*.md` git's union merge: when
two branches each add a line at the same place in a plate or in the decision log, both lines
are kept. `tests/hooks/test_plans_merge.sh` holds that, and that a source file still
conflicts. The push chain renumbers any `OPEN` number two gathered branches gave to
different questions.

## Uses

- `git` 2.36 or newer, for everything. The version is set by `--remerge-diff`, which
  `changed-files.sh` uses on merges.
- `bash`. The scripts run under the bash 3.2 that macOS ships.
- `npm` and the scripts in `package.json`: `.githooks/pre-push` and `mark-ready.sh` run `check`, and the workflow runs
  `lint`, `typecheck`, `test` and `build`.
- Inside the module: `has-source-changes.sh` and `is-skippable-commit.sh` call `changed-files.sh`;
  `unreviewed-commits.sh` calls `is-skippable-commit.sh` and reads what `mark-reviewed.sh` wrote;
  `.githooks/pre-push` calls `unreviewed-commits.sh`; `mark-ready.sh` and `finished-branches.sh` call
  `worktree-of-branch.sh`. `finished-branches.sh` also relies on `chain-worktree.sh` keeping each open
  checkout in a folder under `.chain-worktrees/`, and reads the marks `mark-ready.sh` wrote.
  `push-gate-status.sh` calls none of them.

## Used by

| Script | Called by |
|---|---|
| `.githooks/pre-push` | git, before every push, in a clone where `git config core.hooksPath .githooks` has been run |
| `.claude/hooks/push-gate-status.sh` | Claude Code, when a session starts, as set in `.claude/settings.json` |
| `.claude/hooks/mark-ready.sh` | An agent, on its own branch when the work is finished (`AGENTS.md`, rule 12). The `push-chain` skill tells an agent that started it to do so |
| `.claude/hooks/worktree-of-branch.sh` | `mark-ready.sh` and `finished-branches.sh` only |
| `.claude/hooks/finished-branches.sh` | The `push-chain` skill, in a run the owner typed, to choose the branches to gather |
| `.claude/hooks/unreviewed-commits.sh` | `.githooks/pre-push`; the `push-chain` skill, to work out its range |
| `.claude/hooks/chain-worktree.sh` | The `push-chain` skill, to open the checkout, land the documentation commit and close the checkout |
| `.claude/hooks/mark-reviewed.sh` | The `push-chain` skill, at the end of each round of its document-and-review stage, before any push |
| `.claude/hooks/has-source-changes.sh` | The `push-chain` and `uncle-bob` skills, to pick the commits worth a code review |
| `.claude/hooks/is-skippable-commit.sh` | `unreviewed-commits.sh`; the `document-commit` and `uncle-bob` skills, to leave out documentation commits; the `document-commit` subagent, to confirm its own commit carries the trailer |
| `.claude/hooks/changed-files.sh` | `has-source-changes.sh` and `is-skippable-commit.sh` only |
| `tests/hooks/test_push_checks.sh` | `tests/run-all.sh` |
| `.github/workflows/checks.yml` | GitHub, on every push and pull request |

## Configuration and data

| What | Where | Meaning |
|---|---|---|
| Push hook switch | `git config core.hooksPath .githooks`, once per clone | Turns on `.githooks/pre-push`. Without it, no push from that clone is checked, an agent's included. The hook file must also be present and executable in the checkout. |
| Session notice wiring | `.claude/settings.json`, under `hooks.SessionStart` | Runs `push-gate-status.sh` when an agent session starts. |
| `SKIP_PUSH_CHAIN` | Set to `1` directly in front of one push: `SKIP_PUSH_CHAIN=1 git push` | The owner's skip of the push chain for one push. It does not skip `npm run check`. Only the value `1` skips. Only the owner uses it (`AGENTS.md`, rule 12). |
| `Docs-Sync:` trailer | The message of a documentation commit | Marks the commit as the chain's own output. |
| `refs/chain/reviewed/<hash>` | The local clone's git references | One per commit recorded by the chain. Never pushed. |
| `refs/chain/ready/<branch>` | The local clone's git references | One per branch marked ready, pointing at the commit it was marked at. Never pushed. Removed by the `push-chain` skill once a release that gathered the branch is confirmed. |
| `local/` and `release/` branch names | Top of `.claude/hooks/finished-branches.sh` | A branch whose name starts with either is never offered for gathering. The `push-chain` skill names its own branch `release/<date>-<short hash of main>`. |
| `docs-sync/<short hash>` | A local branch | A documentation commit that could not be landed, kept for the owner to merge. |
| `.chain-worktrees/` | Root of the checkout the chain was started in, ignored by git | The chain's checkouts, and a temporary file while a commit is landed. A folder in it marks the branch checked out there as having a chain open. |
| `.test-tmp/` | Repository root, ignored by git | The tests' throwaway repositories. Removed when the tests end. |
