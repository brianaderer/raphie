---
name: push-chain
description: Takes finished work from its branches to a confirmed main on GitHub. Typed by the owner, it gathers the branches their agents have marked ready into one release branch, builds and tests it, documents and reviews it once, pushes the release branch and watches its run on GitHub, moves main only on green, and confirms the result from a fresh clone. Started by an agent, it does only the middle part (one documentation commit and one review for the commits about to be pushed, then the record that lets a push through) and never pushes. Takes branch names to gather, or a range (from..to) for the middle part alone.
argument-hint: "[--fast] [branch ...] | [from..to]"
---

# /push-chain

Arguments: `$ARGUMENTS`

One command from finished branches to a confirmed `main` (`AGENTS.md`, rules 6 and 12). Its
middle part is one documentation commit and one review per push, however many commits the push
holds.

## Who started it decides how far it goes

- **The owner typed `/push-chain` in this turn.** That is the owner's word to push this one run
  (`AGENTS.md`, rule 6). Run every stage, 1 to 7, without stopping to ask.
- **An agent started it**, because a push was refused or to prepare a branch. Run stage 3 only,
  on the current branch, then report (stage 7). Do not gather, do not push, do not merge.
  When the branch is finished, mark it ready (`.claude/hooks/mark-ready.sh`), so that the
  owner's next run gathers it.
- **The argument is a range** (`from..to`): stage 3 only, on that range, whoever started it.

If it is not plain which of these holds, it is the second.

Long steps (the build, the documentation, the reviews, the boot test, the watch) run in
background subagents or background commands, so the conversation with the owner stays free.

## Fast mode: `/push-chain --fast`

For a release that must not wait on small things (ruled 2026-12-23, after three releases in a
row each took one to two hours of fixing and reviewing again). The owner asks for it with
`--fast`, or by saying so in the message that carries `/push-chain`. Every stage still runs;
stage 3 changes:

- **One review pass, never two.** The documentation, the clean-code review and the brief check
  each run once, together.
- **Only a critical finding holds the release.** Critical means one of: a secret printed,
  logged, stored or committed; user data dropped or lost; the product broken for a person
  using it on an ordinary path; a breach of the rules for text a model reads (`AGENTS.md`,
  rule 9); a stand-in or a recording answering for the real thing without the person being
  told; a test that cannot fail guarding one of these. The reviewers are told this list and
  asked to rank against it. Whoever runs the chain decides whether a finding meets it, and
  says in the report which findings were weighed and set aside.
- **A critical finding is fixed in one commit**, test first, and that commit is read once more
  by the reviewer. A second critical finding in the fix stops the run and goes to the owner.
- **Everything else goes on the laundry list** and the release moves on: no fix commit, no
  second pass. See below.
- **The boot test runs once**, from GitHub after `main` has moved (stage 6), not before the
  push as well.
- **`main` does not wait for the run on GitHub** (ruled 2026-12-23). Stage 4 is left out: no
  release branch is pushed. Once 3.8 has recorded HEAD, the release goes straight to `main`
  (stage 5), through git's own check, which has just run the whole of the project's checks on
  this machine. The push starts the run on GitHub, on `main`; it is watched in the background
  and its result reported when it arrives, while the boot test and the next release go ahead.
  A red run there is told to the owner at once with the failing step and its output, and is
  then handled as a defect in the full way, outside fast mode: reproduced, a failing test, a
  fix on a branch, and a run of the chain that does wait for GitHub.
- **Reviewers and boot tests make no copy of the project** and install nothing; they run what
  they need in the release worktree, one test file at a time. Each copy is about 676 MB, and
  copies filled the disk on 2026-12-23.

What fast mode never skips: the build and the tests of stage 2, git's own check on the push,
and the check that no branch with a held-back commit is gathered. The run on GitHub still
happens and is still reported; fast mode only stops waiting for it.

## The laundry list

Findings that do not hold a release are not lost and do not wait for the owner (ruled
2026-12-23). They no longer block releases, in either mode.

- **Where it lives.** `README.md`, under "With more time", in the section "Known gaps": one
  plain sentence per item, saying what happens and what would be done. The chain adds the
  release's items there in a documentation-only commit before the push.
- **Who clears it.** After each release, whoever ran the chain hands the list to subagents, in
  one batch per release. Items are grouped so that no two subagents edit the same files. Each
  subagent works in a worktree on its own branch, test first with each test seen to fail
  (`AGENTS.md`, rules 3 and 4), and marks its branch ready when its check passes. It does not
  push.
- **How it reaches `main`.** The next release gathers those branches like any other, and
  removes from "Known gaps" each item a gathered branch closed.
- **What a subagent leaves alone.** An item that needs the owner to choose between designs is
  written up as an open question in `plans/90-open-questions.md` and stays on the list. An
  item whose fix would need a paid model call, such as recording an end-to-end run again,
  stays on the list with that reason beside it.

## 1. Gather the finished branches

```bash
git fetch origin
.claude/hooks/finished-branches.sh main
```

It prints one line per branch that holds commits `main` does not have: `ready`, with the number
of commits, or `held`, with the reason. Give the owner every line as printed.

- If `origin/main` holds commits the local `main` does not, stop and say so: the release would
  be built on an old base.
- **A branch is ready only when the agent that worked on it has marked it so**
  (`.claude/hooks/mark-ready.sh`), at the commit it now stands on. Nothing is guessed: a branch
  nobody marked is held, however finished it looks, and so is one that has moved since its mark.
- The chain never marks a branch on another agent's behalf. An agent marks its own branch when
  its work is committed and its own checks pass, and says so in its report. The script runs
  `npm run check` in the branch's worktree itself, and refuses the mark when the check fails,
  when anything there is uncommitted, when the packages are not installed, or when no worktree
  has the branch checked out.
- With no argument, gather every `ready` branch.
- With branch names as arguments, gather only those, and only the ones printed as `ready`. Name
  each one asked for that is `held`, with its reason.
- If nothing is left to gather, say so and stop.

Open the release branch in a worktree of its own and merge each branch into it, oldest first:

```bash
release="release/$(date +%Y-%m-%d)-$(git rev-parse --short main)"
git worktree add -b "$release" ".worktrees/${release//\//-}" main
cd ".worktrees/${release//\//-}"
git merge --no-edit <branch>
```

- **A merge that conflicts is undone** (`git merge --abort`) and the branch is left out, named
  with the files that conflicted. A conflict is never resolved here: the session that owns the
  branch resolves it, on that branch.
- **Plates and the decision log do not conflict** when two branches each add a line at the
  same place: `.gitattributes` has git keep both (ruled 2026-12-23). Two branches can
  therefore each have given a different question the same `OPEN` number. After gathering,
  look for a number that now names two questions in `plans/90-open-questions.md`; the chain
  renumbers it itself, and asks nobody: the question of the branch gathered later takes the
  next free number, in the decision log and everywhere under `plans/`, `docs/` and
  `README.md` that the later branch refers to it, in a documentation-only commit that says
  which number became which. The report names each renumbering.
- A merge that brings in nothing is said so.
- If every branch was left out, remove the worktree and the release branch, say so and stop.

Every later stage runs in the release worktree.

## 2. Build and test what was gathered

Before a review is spent on it, the merged result must stand up on its own:

```bash
[ -f package.json ] && npm ci && npm run check
tests/run-all.sh
```

Run each command that exists in the merged tree, and say which did not exist. On the first
failure stop, show the failing output, and leave the release worktree in place for inspection.
Nothing is reviewed and nothing is pushed. The failure is a defect on the branch that brought
it; it is fixed there, and the chain is run again.

## 3. Document and review, once

### 3.1 Work out the commits

With a range as the argument, use it. Otherwise use the current branch's commits that are not
yet pushed:

```bash
.claude/hooks/unreviewed-commits.sh '@{upstream}..HEAD'    # the branch has an upstream
.claude/hooks/unreviewed-commits.sh HEAD --not --remotes   # it does not
```

The script prints, oldest first, the commits that change more than documentation and have not
been through the chain. Call the list `<commits>` and the newest of them `<tip>`.

If it prints nothing, say "nothing to document or review" and go on to stage 4.

The working tree must be clean of changes to documentation files the chain may touch; if
`git status --porcelain -- docs README.md` shows any, say so and stop.

**A merge commit made in stage 1** whose merged branch was already recorded as reviewed is not
reviewed again whole. Only what the merge itself changed is reviewed
(`git show --remerge-diff <merge>`); when that is empty there is nothing to review in it.

### 3.2 Open the chain's worktree

The chain must see only the commits being pushed, whatever else is half done in the checkout.

```bash
WT=$(.claude/hooks/chain-worktree.sh create <tip>)
```

### 3.3 Document the range, once

Start the `document-commit` subagent with the worktree path `$WT` and `<commits>`, each with its
subject line. Its work includes bringing each plate the range concerns up to date and adding a
dated entry to that plate's change log (`AGENTS.md`, rule 5). Wait for it. From its report take:
whether it committed (call that commit `<docs>`), and whether the steps to start the project
changed.

### 3.4 Land the documentation commit

Only if the subagent committed:

```bash
.claude/hooks/chain-worktree.sh land <tip> <docs>
```

- It prints the landed commit: the documentation is on the current branch, holding only its own
  files and keeping its `Docs-Sync` trailer. Nothing else staged or edited was touched.
- Exit 3: those documentation files have local edits in the checkout, so the commit was left on
  the branch `docs-sync/<tip>`. Say so plainly and stop here, without recording. The owner
  merges it once those edits are committed, and the chain is run again.
- Exit 4: the documentation commit changes no files, so nothing was landed. Say so, and carry on
  as if the subagent had not committed: there is no `<docs>` in the steps below.

### 3.5 Review the range, once

Of `<commits>` and `<docs>`, keep those for which `.claude/hooks/has-source-changes.sh <sha>`
exits 0. If any remain, start the `uncle-bob` subagent with the worktree `$WT` and those commits,
oldest first. The documentation commit is included because it may have corrected a comment, and
comments are reviewed. If none remain, skip the review and say so.

**Check the range against the brief**, started together with the review: if any commit
remained, start the `brief-check` subagent with the worktree `$WT` and those commits. It checks
the code against every direct instruction in `docs/challenge-brief.md`, using the checklist
`docs/challenge-criteria.md`. A row it reports as broken is a must-fix finding. In a second
round the check is run again only if the fix commit changes something a row of the checklist
can depend on: when it changes only the agent tooling (`.claude/`, `.githooks/`, `tests/hooks/`,
`tests/skills/`) or documentation, say that the first round's result stands. A row not yet
built holds nothing back, unless the owner has said this push is the submission: then every such
row is reported to the owner before the push is recorded.

**Check the README's account of confidence** (ruled 2026-12-23), in the same pass. `README.md`
has a section, "How the tool handles confidence", that states how the helper's confidence
scores are handled: the lines, the treatment on each side, and the reasons. It must say what
the code and the prompt do. When the range touches anything that decides that (the prompt
texts under `src/agent/prompts/`, the code that turns a confidence into a treatment, the
settings for the lines, or the confidence section of `plans/10-agent.md`), read the section
against them. A difference is a must-fix finding, fixed in the README in the same commit as
the other fixes. The section is never left describing an earlier strategy.

### 3.6 Close the chain's worktree

```bash
.claude/hooks/chain-worktree.sh remove "$WT"
```

### 3.7 Boot test

If 3.3 reported that the steps to start the project changed, run `/test-boot` on the current
HEAD.

### 3.8 Act on the findings, then record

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
  3. Run stage 3 again. That fix commit is not recorded, so the push stays refused until the
     second round ends clean.
- **Stop after two rounds.** If the same finding returns, do not go round again and do not
  record it as reviewed. Give the owner both versions and why the fix did not satisfy the
  review. The owner decides whether to push. Nothing is pushed by this run.

An agent that started the chain itself goes from here to stage 7.

## 4. Push the release branch and watch its run

Only in a run the owner typed, and only once 3.8 recorded HEAD. The checks run on GitHub before
`main` moves, so a red mark is found while `main` still holds the last good commit.

```bash
sha=$(git rev-parse HEAD)
git push origin "HEAD:refs/heads/$release"
gh run list --commit "$sha" --json databaseId,workflowName,status,conclusion,url
```

- The push is an ordinary one. Git's own hook checks it again; nothing is skipped and nothing is
  forced.
- **Refused by the hook:** show its output and stop. Either the record and the commits disagree,
  which is a defect in the chain, or the project's own checks failed, which is a defect in what
  was gathered. Neither is pushed past.
- **The pushed tree has no file under `.github/workflows/`:** there is nothing to watch. Say
  exactly that. It is not a green mark. Go on to stage 5.
- A run can take some seconds to appear. Ask again for up to a minute before saying none came.
- Watch each run to its end: `gh run watch <id> --exit-status`.
- **Red:** read the failing step (`gh run view <id> --log-failed`) and tell the owner at once,
  with the step and its output. `main` is not moved. The release branch stays on GitHub and in
  its worktree for inspection. The failure is a defect like any other: reproduced locally, a
  failing test, a fix on the branch that brought it, and a new run of the chain.

## 5. Promote to main

Only when every run in stage 4 ended green, or there was none to watch.

```bash
git push origin HEAD:main
```

- **Refused by GitHub because `main` moved:** stop and say so. Someone pushed while the chain
  ran; the run starts again from stage 1.
- The push starts the workflow again, on `main`, for the commit that was just green. Watch that
  run to its end as well and report it; a red mark here is reported the same way.

Then bring the local `main` level, in the checkout that has it:

```bash
git -C <the checkout holding main> merge --ff-only <release branch>
```

If that checkout has edits in the way, leave it, and tell the owner that the local `main` is
behind GitHub and why.

## 6. Confirm what GitHub holds

```bash
git ls-remote origin refs/heads/main     # must print $sha
```

Then run `/test-boot $sha github`, naming the pushed commit and not `main`, since the local
`main` may have been left behind: a fresh clone from GitHub, the README followed as written,
the project used.

When both hold, remove the release worktree, delete the release branch here and on GitHub
(`git push origin --delete "$release"`), since `main` now contains it, and remove the mark of
each gathered branch (`git update-ref -d refs/chain/ready/<branch>`). The gathered branches and
their worktrees are left alone: they belong to the sessions that made them.

## 7. Report

Tell the owner, in prose and in this order:

- how the chain was started, and so how far it went;
- each branch: gathered, or left out and why;
- the build and the tests: the commands run and their result;
- which commits were covered, what was documented and the landed commit, the review's findings
  by severity and what was done about each, the boot test's result if it ran;
- for a run the owner typed: the runs on GitHub with their links and results, the commit now
  on `main`, and what the fresh clone showed;
- for a run an agent started: whether the push may now go. It waits for the owner's word;
- the laundry list: what this release added to it, what was weighed as critical and set
  aside, and which subagents were started on which items.

Each statement is marked as verified or inferred (`AGENTS.md`, rule 2). A stage that did not
run is said not to have run.
