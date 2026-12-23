# 05 — Continuous integration (DRAFT)

[← Index](00-index.md) · [04 Groundwork](04-groundwork.md) · [Open questions](90-open-questions.md)

## Goal

The linter and the tests run by themselves on every push, and the result is on record beside the
commit, where the person judging the work can see it.

It is planned here before it is built.

It is separate from the push chain of `AGENTS.md`, rule 12. The chain is a model reading the
code before a push; this is a machine running the checks, with no model, on a clean computer
that has never seen this laptop's files. Each catches what the other cannot.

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

**Someone watches the result** *(proposed)*. A push is not finished when it leaves the laptop. The
agent that pushed waits for the workflow's run on that commit (`gh run watch --exit-status`) and
reports its result. On a red mark it reads the failing step's log (`gh run view --log-failed`),
treats it as a defect like any other (reproduce it locally, failing test, fix), and says so to the
owner at once. Without this, a red mark is noticed only when GitHub's email is read.

A red mark does not undo the push. It is fixed by a new commit, never by rewriting history
(`AGENTS.md`, rule 6).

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

Nothing.

## Decided

- 2026-12-23: The gate before a push is git's own hook, `.githooks/pre-push`, and the checks run there.
  This replaces "both existing checks": the check that read each shell command inside an agent
  session has been removed (`AGENTS.md`, rule 12).
- 2026-12-23: The checks run on the laptop before a push leaves, and again on GitHub. *(The place
  they run locally is superseded by the entry above.)*
- 2026-12-23: The linter and the tests run on every push.
- 2026-12-23: Biome is the linter (plate 04).

## Change log

What changed in this plate or in the build of it, newest first. Nothing built yet.

- 2026-12-23: Added that the agent which pushes watches the workflow's run and acts on a red mark (proposed).
- 2026-12-23: From a consistency review: the local checks moved to git's own hook, the only gate left; `npm run check` and the workflow's steps made to agree with plate 04, build included; the workflow's place in the rollout made to agree with plate 04.
- 2026-12-23: Local check before a push ruled in; the workflow gains the build step and runs the tests with `vitest`.
- 2026-12-23: Plate written.
