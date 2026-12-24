# 05 — Continuous integration (DRAFT)

[← Index](00-index.md) · [04 Groundwork](04-groundwork.md) · [Open questions](90-open-questions.md)

## Goal

The linter and the tests run by themselves on every push, and the result is on record beside the
commit, where the person judging the work can see it.

The local check and the workflow are built. The proving runs on GitHub remain.

It is separate from the push chain of `AGENTS.md`, rule 12, which this plate also describes below.
The chain is run by a model, which reads the code before a push; this is a machine running the
checks, with no model, on a clean computer that has never seen this laptop's files. Each catches
what the other cannot.

## Flow

```mermaid
flowchart TD
  A[git push] --> B{local check before the push leaves: npm run check}
  B -- "lint, type check, a test or the build fails" --> X[the push is refused; the failing output is shown]
  B -- "all pass" --> C[the commits reach GitHub]
  C --> D[GitHub starts the workflow on a clean machine]
  D --> E[check out the commit, install the Node version the project requires]
  E --> F[npm ci: install exactly what the lockfile names]
  F -- "lockfile and package.json disagree" --> R[red mark on the commit]
  F --> G[npm run lint]
  G -- "fails" --> R
  G --> H[npm run typecheck]
  H -- "fails" --> R
  H --> I[npm test]
  I -- "fails" --> R
  I --> J[npm run build]
  J -- "fails" --> R
  J --> K[tests/run-all.sh: the tests of the agent tooling]
  K -- "fails" --> R
  K -- "all pass" --> OKAY[green mark on the commit]
  R --> N[GitHub emails the owner; the log of the run is kept by GitHub]
```

**Someone watches the result** (decided). A push is not finished when it leaves the laptop. The
agent that pushed waits for the workflow's run on that commit (`gh run watch --exit-status`) and
reports its result. On a red mark it reads the failing step's log (`gh run view --log-failed`),
treats it as a defect like any other (reproduce it locally, failing test, fix), and says so to the
owner at once. Without this, a red mark is noticed only when GitHub's email is read.

A red mark does not undo the push. It is fixed by a new commit, never by rewriting history
(`AGENTS.md`, rule 6).

## From finished branches to a confirmed main

The push chain (`AGENTS.md`, rule 12; `.claude/skills/push-chain/SKILL.md`) is one command for
the whole road, so that "pushed" and "reviewed" are never mistaken for each other.

```mermaid
flowchart TD
  S{who started /push-chain} -- "an agent" --> M
  S -- "the owner typed it" --> G[gather: list the branches ahead of main, ready or held]
  G -- "nothing ready" --> STOP1[say so and stop]
  G --> MG[merge each ready branch into a release branch in its own worktree]
  MG -- "a merge conflicts" --> LEFT[undo that merge; the branch is left out and named]
  MG --> B[build and test the merged result]
  B -- "fails" --> STOP2[show the output; nothing is reviewed or pushed]
  B --> M[document once, review once, check against the brief, boot test]
  M -- "a must-fix survives two rounds" --> STOP3[the owner is given both versions; nothing is pushed]
  M --> REC[record the tip as reviewed]
  REC -- "started by an agent" --> RPT[report that the push awaits the owner's word]
  REC -- "typed by the owner" --> PB[push the release branch to GitHub under its own name]
  PB -- "refused by the hook" --> STOP4[show the output and stop; nothing is forced]
  PB --> W[watch the workflow's run on that commit]
  W -- "red" --> RED[read the failing step, tell the owner at once; main has not moved]
  W -- "no workflow in the pushed tree" --> NONE[say there was nothing to watch]
  W -- "green" --> P[push the same commit to main]
  NONE --> P
  P -- "main moved meanwhile" --> STOP5[say so and stop; the run starts again]
  P --> C[confirm: GitHub's main is that commit; a fresh clone from GitHub starts and runs]
  C --> DONE[report the commit, the run's link and what the fresh clone showed]
```

**Which branches are gathered.** `.claude/hooks/finished-branches.sh` lists every local branch
holding commits `main` does not have. A branch is ready when the agent that worked on it has
marked its newest commit ready with `.claude/hooks/mark-ready.sh` and, if a worktree has it
checked out, nothing there is uncommitted and no push chain is open in it. It is held when
nobody has marked it, when it has moved since it was marked, when it has uncommitted work, when
a push chain is open on it, when git cannot read its worktree (its folder was deleted, for
instance), when its name starts with `local/` (such a branch never leaves the machine), or when
it is a release branch an earlier run made. Nothing is guessed from the state of the files: the
mark is the agent's own statement that the work is finished. For a branch that holds the project,
`mark-ready.sh` writes the mark only when `npm run check` passes in the branch's worktree.

**What makes a repeat safe.** Gathering merges into a new branch and changes no gathered branch.
A commit recorded as reviewed is not reviewed again. A push that fails leaves `main` as it was.

## Edge contracts

**The workflow** *(proposed)*: one file, `.github/workflows/checks.yml`, with one job.

- Runs on every push to any branch, and on every pull request.
- Uses the Node version named in `.nvmrc`, so the workflow and the README cannot drift apart.
- Runs `npm ci`, then the four parts of `npm run check` as one step each, so the failing one is
  named: `npm run lint`, `npm run typecheck`, `npm test` (`vitest`, with coverage) and
  `npm run build`. Then `tests/run-all.sh`, the shell and Python tests of the agent tooling.
- Needs no secret. The tests make no call to OpenAI and none to the helper; they use a local
  server (plates 01 and 02). The key is never given to the workflow (`AGENTS.md`, rule 8).
- Has read-only permission on the repository and nothing else.

**One command for all of it** *(proposed)*: `npm run check` runs lint, type check, the tests with
coverage, and the build, so the workflow, the local hook and a person all run the same thing.

**Where the checks are hooked to a push** (decided). Git's own hook, `.githooks/pre-push`, runs
`npm run check` on every push, from a terminal or from an agent, and refuses when it fails,
showing the output. The workflow then runs the same on GitHub when the commits arrive. The hook
checks the files as they are in the working folder *(proposed)*; with no `node_modules/` it
refuses and says to run `npm install` *(proposed)*; the one-push skip that passes the push chain
does not skip these checks *(proposed)*.

## Tests

A workflow cannot be tested before it exists on GitHub, so its proof is a run (`AGENTS.md`,
rule 3, item 2: a guard nobody has seen fail is a hope):

- the first push with the workflow shows a green mark;
- after a push, the agent's report names the run and its result; on the deliberate lint error
  below it reports the failing step without being asked;
- a branch holding one commit with a deliberate lint error shows red at the lint step, and one
  with a failing test shows red at the test step. The branch is then deleted on the owner's word;
- `tests/hooks/test_push_checks.sh` gains a case where a failing
  `npm run check` refuses the push, and one where a passing run lets it through.

## Rollout

1. After plate 04, since there is nothing to lint or test before then. The workflow goes in as
   the last step of plate 04.
2. The three proving runs above.
3. A status badge at the top of `README.md` *(proposed)*.

## Open in this plan

Nothing logged. The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: When two branches each add a line at the same place in a plate or in the
  decision log, git keeps both lines and reports no conflict, by a merge setting for
  `plans/*.md` in `.gitattributes`. Every branch adds its row at the top of the same table and
  its entry at the top of a change log, so any two collided on that line and the second was
  left out of a release. The cost accepted: two branches that give different questions the
  same `OPEN` number merge silently. The push chain looks for that after gathering and
  renumbers it itself: the question of the branch gathered later takes the next free number,
  wherever that branch refers to it.
- 2026-12-23: In fast mode `main` moves without waiting for the run on GitHub. The release is
  pushed straight to `main` once git's own check has passed the whole of the project's checks
  on this machine; the run on GitHub still happens, is watched afterwards and is reported. A
  red run there is handled outside fast mode. Outside fast mode the release branch is still
  pushed and its run watched before `main` moves. The reason: the same checks had just passed
  locally, no release had gone red on GitHub after passing here, and each wait cost several
  minutes of every release.
- 2026-12-23: Findings that do not hold a release go on a laundry list, in `README.md` under
  "Known gaps". After each release the list is handed to subagents in one batch, each on its
  own branch; the next release gathers what they finished. The list never holds a release.
- 2026-12-23: The push chain has a fast mode, `/push-chain --fast`: one review pass, and only
  a critical finding is fixed before the push. Three releases in a row had each taken one to
  two hours of fixing and reviewing again, and releases had become the bottleneck for the
  sessions building features.
- 2026-12-23: A branch that holds the project is marked ready only when `npm run check` passes
  on it. `.claude/hooks/mark-ready.sh` runs the check in the worktree that has the branch
  checked out and refuses the mark when it fails or cannot be run. A release run had stopped
  at its build stage because a marked branch failed its own linter.
- 2026-12-23: The formatter leaves Markdown under `src/` alone. Those files are prompts, text a
  model reads, and a tool does not reflow them (`AGENTS.md`, rule 9).
- 2026-12-23: The release branch is pushed to GitHub under its own name and its run watched
  before `main` moves; `main` is moved only on a green run, or when the pushed tree has no
  workflow to run. This replaces pushing straight to `main` and watching afterwards, which
  found a red mark only once `main` had changed.
- 2026-12-23: The push chain gathers a branch only when the agent that worked on it has marked
  it ready. This replaces judging a branch finished from a clean worktree, which offered idle
  and stale branches alongside finished ones.
- 2026-12-23: The refusal printed by `.githooks/pre-push` names the form of the chain that
  reviews and records without pushing.
- 2026-12-23: In a second round the check against the brief is run again only when the fix
  commit changes something the checklist can depend on.
- 2026-12-23: The push chain, typed by the owner, is one command from finished branches to a
  confirmed `main`: it gathers the finished branches, builds and tests the result, documents and
  reviews it once, pushes to `main`, watches the run on GitHub *(superseded: the release branch is
  pushed and its run watched before `main` moves, see above)* and confirms from a fresh clone.
  Typing it is the owner's word to push, for that run. Started by an agent, it reviews and
  records and never pushes. The existing skill is extended; no second skill is made, because a
  skill named for a push that never pushed was taken for one that did.
- 2026-12-23: The agent that pushes watches the workflow's run on that commit and acts on a red
  mark. This was proposed above and is now part of the push chain.
- 2026-12-23: The type check, with the linter, tests and build, is enforced on every push by the pre-push hook and by the GitHub workflow.
- 2026-12-23: The gate before a push is git's own hook, `.githooks/pre-push`, and the checks run there.
  This replaces "both existing checks": the check that read each shell command inside an agent
  session has been removed (`AGENTS.md`, rule 12).
- 2026-12-23: The checks run on the laptop before a push leaves, and again on GitHub. *(The place
  they run locally is superseded by the entry above.)*
- 2026-12-23: The linter and the tests run on every push.
- 2026-12-23: Biome is the linter (plate 04).

## Change log

- 2026-12-24: Checked on the owner's instruction to mark the plates that are built; this one keeps its draft mark, because it is built in part. Not built: the proving runs on GitHub (rollout step 2) have not been made, and the status badge at the top of `README.md` (rollout step 3) is not there. The workflow, `npm run check` and the pre-push hook are built.
What changed in this plate or in the build of it, newest first.

- 2026-12-23: Built, in the commit that adds this entry: `.gitattributes` gives `plans/*.md`
  git's union merge; `tests/hooks/test_plans_merge.sh` holds that two rows added to the
  decision log are both kept and that a source file still conflicts, and `tests/run-all.sh`
  runs it. The push-chain skill says so under its gather stage.
- 2026-12-23: Fast mode no longer waits for the run on GitHub before `main` moves, as ruled
  under Decided: written into `.claude/skills/push-chain/SKILL.md` and `AGENTS.md`, rule 12,
  in the commit that adds this entry. An instruction an agent follows: no script changed.
- 2026-12-23: The push chain's fast mode and the laundry list, both ruled under Decided, are written
  into `.claude/skills/push-chain/SKILL.md` and `AGENTS.md`, rule 12 (`d14977e`). They are
  instructions an agent follows: no script changed, so no test covers them.
- 2026-12-23: Built (da0a583), as ruled under Decided: `.claude/hooks/mark-ready.sh` runs `npm run check` before it marks a branch that holds a `package.json`, and ends in exit 1 without a mark when the check fails, when the branch's worktree has uncommitted work, when its packages are not installed, or when no worktree has the branch checked out. It now shows git's own message when the mark cannot be written. The lookup of a branch's worktree is one script, `.claude/hooks/worktree-of-branch.sh`, used by it and by `.claude/hooks/finished-branches.sh`. `biome.json` leaves Markdown under `src/` alone. The paragraph on which branches are gathered says the check is run. Each refusal has a test in `tests/hooks/test_push_checks.sh`, and that file passes. Still to come: the proving runs on GitHub.
- 2026-12-23: Two failures in marking and gathering branches now say what is wrong (aece918). `.claude/hooks/finished-branches.sh` holds a marked branch when git cannot list the worktrees; before, it called the branch ready without checking its worktree. `.claude/hooks/mark-ready.sh` ends in exit 2 with a hint when git cannot write the mark, for instance because an old mark is in the way. Each has a test in `tests/hooks/test_push_checks.sh`, and that file passes. Under Decided, the order of pushing to `main` and then watching is marked superseded by the later ruling. Still to come: the proving runs on GitHub.
- 2026-12-23: Four rulings after the chain's first full run recorded under Decided, and the flow and the gathering paragraph changed to match. Built (3717af2): `.claude/hooks/mark-ready.sh`; the mark required by `.claude/hooks/finished-branches.sh`; the release branch pushed and watched before `main` in `.claude/skills/push-chain/SKILL.md`; the new refusal text in `.githooks/pre-push`; and the smaller defects the first run's reviews listed (a worktree that lost its `.git` file, a very long list of open chains or of local edits, a tag sharing a branch's name, an untested listing failure). The tests of both scripts in `tests/hooks/test_push_checks.sh` pass. The two entries below that call the workflow on GitHub not built, one of them `npm run check` and its place in the push hook as well, were written on a branch without them; all are built and are in this branch since 3cb9e7c. Still to come: the proving runs on GitHub.
- 2026-12-23: Four defects in the push chain's branch list fixed in `.claude/hooks/finished-branches.sh` (1c90ac4): a branch is now held when git cannot read its worktree, which closes OPEN-24, and when its worktree has a very long list of uncommitted files, which was read as clean; a failure to list or count branches ends in exit 2; and the rule that holds release branches has a test. The list of reasons above gained the unreadable worktree. The skill's confirm stage now boot-tests the pushed commit by its hash. The script's eleven tests pass. The workflow on GitHub, `npm run check` and its place in the push hook are still not built.
- 2026-12-23: The push chain extended to gather, build and test, push, watch and confirm; the section "From finished branches to a confirmed main" added. Built: `.claude/hooks/finished-branches.sh` with its tests in `tests/hooks/test_push_checks.sh`, and the rewritten `.claude/skills/push-chain/SKILL.md` (964c2db). The script's seven tests pass. The workflow on GitHub is not built yet, so there is no run to watch. One fault in the script is logged as OPEN-24.
- 2026-12-23: The test that could fail by chance is gone, so it can no longer refuse a push or mark a
  commit red for no fault in the code (`2535d9e`, OPEN-17 resolved). The proving runs on GitHub remain.
- 2026-12-23: The goal says what is built. The two cases asked of `tests/hooks/test_push_checks.sh`
  exist and pass, with three more: packages not installed, the owner's skip, and a push that only
  deletes a branch. One test of the project can fail by chance (OPEN-17).
- 2026-12-23: Built (`d61f8ba`): `.githooks/pre-push` runs `npm run check` and refuses on failure or missing packages, never skipped by the owner's one-push skip; `.github/workflows/checks.yml` added. The proving runs on GitHub wait for the first push that carries the workflow.
- 2026-12-23: Added that the agent which pushes watches the workflow's run and acts on a red mark (proposed).
- 2026-12-23: From a consistency review: the local checks moved to git's own hook, the only gate left; `npm run check` and the workflow's steps made to agree with plate 04, build included; the workflow's place in the rollout made to agree with plate 04.
- 2026-12-23: Local check before a push ruled in; the workflow gains the build step and runs the tests with `vitest`.
- 2026-12-23: Plate written.
