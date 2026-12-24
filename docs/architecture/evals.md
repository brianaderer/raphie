# Scores and the smoke suite

[← Architecture index](README.md)

## Purpose

`src/evals/` holds the smoke suite of `plans/15-smoke-and-evals.md` and the arithmetic of its
scores. The suite runs the real email graph a chosen number of passes over a chosen set of cases,
against the live model and the program's own stand-in helper playing the scenario each case
names, runs the guards and every other known check on each
email, scores each email with embeddings, and writes a report for a person and the same as JSON
for comparing two suite runs. A person runs it (`npm run smoke`); nothing `npm test`,
`npm run check` or continuous integration runs starts it. Its own tests drive it end to end
against stand-ins on this machine.

The arithmetic (`cosine.ts`, `aggregate.ts`) holds no model and makes no call, and is shared with
the guards' alignment score (`src/guards/alignment.ts`).

## Public interface

| Name | File | What it does |
|---|---|---|
| `npm run smoke -- [--cases <name,...>] [--passes <n>] [--limit-usd <dollars>]` | `src/evals/smoke.ts` | The command. Exit 0 when the suite ran, whatever it found; 1 when the spending limit, or reference texts that could not be embedded, stopped it, or the database could not start; 2 for an option or setting written wrong or missing, with a line for each. |
| `npm run smoke:compare -- <first folder> <second folder>` | `src/evals/compare-results.ts` | Prints two suite runs side by side. Exit 2 when a folder holds no `results.json`. |
| `runSmokeCommand(commandLine, environment)`, `NotReadyError` | `src/evals/smoke-command.ts` | The command's work, and the refusal that names everything missing before any call. |
| `runSuite(plan, parts)` | `src/evals/suite.ts` | The reference texts, then every pass the limit allows, then each case's figures. |
| `runPass(smokeCase, pass, parts)` | `src/evals/pass.ts` | One run of the email graph under a new run key, its checks and its scores. |
| `readCases()`, `chosenCases(cases, names)`, `UnknownCaseError` | `src/evals/cases.ts` | The cases in `evals/cases/`, each with its sample from `evals/samples/` when it has one. |
| `checksOf(email)`, `recordCheckOf(stored, drafts)` | `src/evals/checks.ts` | The checks beside the guards. |
| `paragraphsOf(text)`, `bodyOfEmail(email)` | `src/evals/paragraphs.ts` | Paragraphs cut at each empty line; the body between the greeting and the sign-off. |
| `textsToEmbed(texts)`, `scoresOf(texts, book)`, `SCORE` | `src/evals/scores.ts` | The scores of one email, by name. |
| `VectorBook` | `src/evals/vector-book.ts` | Embeds each text not yet known, in one request through the handler, and gives the vectors back by text. |
| `SpendingLimit`, `modelsWithoutAPrice`, `dollars` | `src/evals/spending.ts` | Spending counted from reported tokens at set prices, and the check before each pass. |
| `caseFiguresOf(passes)` | `src/evals/case-figures.ts` | A case's figures over its passes. |
| `markdownOf(report)` | `src/evals/markdown-report.ts` | `report.md`'s layout, and nothing else. |
| `writeResults`, `readResults`, `NoResultsError` | `src/evals/results-folder.ts` | One results folder per suite run. |
| `comparisonOf(first, second)` | `src/evals/comparison.ts` | Two runs' shares, medians and spreads side by side. |
| `SuiteReport` and the types inside it | `src/evals/suite-report.ts` | The shape of `results.json`. |
| `RecordingGuards` | `src/evals/recording-guards.ts` | The guards, keeping every report, so each draft's verdicts are shown whatever way the run ended. |
| `cosineSimilarity`, `VectorLengthsDifferError`, `ZeroVectorError` | `src/evals/cosine.ts` | The cosine of the angle between two vectors. |
| `figuresOf`, `aggregateOf`, `NoValuesError` | `src/evals/aggregate.ts` | A score's median, lowest, highest and interquartile range; a case's shares. |

## How it works

**Before any call** the command reads its settings and refuses, naming each, when the key, the
spending limit or the price of a model it uses is missing. The cases named are checked against
the case files.

**The reference texts** (the two tone texts of the prompt's `tone` segment, and each chosen
case's sample whole and paragraph by paragraph) are embedded in one request. If it fails the
suite stops before any case runs, since no score could be computed. They are kept for the suite
run only, not between runs.

**A pass** runs `writeEmail` (`src/agent/email-graph.ts`) under a new run key, with the real
handler, the recorder and the checkpointer, guards that keep their reports, and a helper of its
own: `parts.helperPlaying(case.helperScenario)` (`src/evals/smoke-parts.ts`) starts the stand-in
on the case's scenario through `startHelperStandIn` and gives back the helper's client pointed
at it, and the pass closes it when the run has ended. The suite reads neither `HELPER_URL` nor
`HELPER_STUB`. `readCases` refuses a case file whose `helperScenario` is missing or is no
scenario, and reads another folder when `SMOKE_CASES_DIRECTORY` names one. The report names each
case's scenario (`CaseReport.helperScenario`; the line `Helper's stand-in plays: <scenario>.`). Whatever way the run ends, the pass reads back the helper's answer and treatment
from the run's last checkpoint and the stored calls from the database. Every way the graph can end
without an email is the pass's failure, with its reason; the suite goes on. A helper that fails
after its retries is one of those ways: the pass has no email, no writing call and no recorded
helper answer, and its reason is the helper's failure. For an email: the
body is the email without its first paragraph (the greeting) and its last (the sign-off); the
checks run; then one embedding request holds every text not yet embedded: the body, its three
paragraphs when it has three, and the `company_info` text the model was given, rebuilt from the
inputs and the helper's answer (taken from the run's result) by the prompt's own segment. A failed request leaves the email and
its checks, with no scores and the reason.

**The checks**: C6, the name `firstNameOf` (`src/agent/salutation.ts`) gives, the same the
greeting is written with, in the greeting; C7, the company's name or its first word in
the body; three paragraphs; C10's structural hint, a closing question; no greeting or sign-off
from the model; and the record whole, the helper's call and one answered writing call per draft
stored under the run key. A pass passes when it produced an email and every check passed.

**The scores** are cosine similarities from the embedding model's vectors: tone alignment and
input-output correlation by `scoreAlignment` itself, reading the vectors from the book; and, for a
case with a sample, the body against the sample's body. For a body of three paragraphs each score
is also taken per paragraph, the sample's against the sample's paragraph in the same place.

**The spending limit**: each answer's reported tokens are priced from `SMOKE_PRICES`. Before each
pass, what was spent plus the pass's worst case (every draft allowed at the largest writing call
seen, and the largest embedding request seen) must stay within the limit, or the suite stops,
keeping what ran.

**The results folder**, named by the suite run's start, holds `report.md` and `results.json`,
each written beside its place and moved in.

## Uses

- [The agent](agent.md): `writeEmail`, `emailHistory`, the `tone` and `company_info` segments,
  and `firstNameOf`, the name the greeting uses.
- [The guards](guards.md): `Guards`, the brief's conditions, and `scoreAlignment`.
- [The model handler](model.md): `ModelRequestHandler`, `OpenAiProvider`, `OPENAI_WRITING_MODELS`.
- [The helper](helper.md): `GoToMarketHelper`.
- [The command line](cli.md): `startHelperStandIn` (`src/cli/helper-stand-in.ts`) and the
  scenario names (`src/cli/stub-flag.ts`), for the stand-in each pass asks
  ([helper-stub.md](helper-stub.md), [helper-mock.md](helper-mock.md)).
- [The database](database.md): `openDatabase`, `RunRecorder`; the checkpointer.
- [Settings](config.md): `readSettings`, `readSmokeSettings`, `readSpendingLimit`, `readOpenAiKey`.
- [The logger](logger.md), [the alerts](alerts.md) and [the requester](requester.md), as every run
  uses them, and [the events](events.md) of a run.

## Used by

- [The guards](guards.md): the alignment score takes its two numbers with `cosineSimilarity`.
- A person, through `npm run smoke` and `npm run smoke:compare`.

The tests are in `tests/evals/`; `tests/evals/smoke-command.test.ts` runs the command as a child
process against `tests/support/model-stand-in.ts` (writing and embedding on one local address)
and a local helper, over real HTTP and a real Postgres.

## Configuration and data

- Settings: `OPENAI_API_KEY`, `SMOKE_LIMIT_USD`, `SMOKE_PRICES`, `SMOKE_PASSES_PER_CASE`,
  `SMOKE_RESULTS_DIRECTORY`, `SMOKE_CASES_DIRECTORY`, `OPENAI_EMBEDDING_MODEL`, and every setting a
  run of the email graph reads, except `HELPER_URL` and `HELPER_STUB`.
- `evals/cases/*.json`: one case per file, `{ why, helperScenario, inputs, sample? }`.
- `evals/samples/brief-example-1.txt` and `-2.txt`: the brief's two output emails, word for word,
  each paragraph on one line. Reference texts only: they never enter a prompt, which the tests
  check.
- `evals/results/<start time>/`: what each suite run wrote; ignored by git.
