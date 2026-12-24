# Smoke suite runs kept

Each row is one case of one run of the smoke suite (`npm run smoke`, `plans/15-smoke-and-evals.md`)
on a live model, pinned to the commit whose prompt and code it measured and to the day it ran.
In the order of the prompt's history, oldest prompt first; a new run is added at the bottom. The scores are medians over the run's passes.
How to read them, and what they cannot tell, is in [README.md](README.md).

| Date | Commit | Case | Email produced | First draft passed the guards | Three paragraphs | Ends on a question | Every check passed | Similarity to the brief's sample | Paragraph 1 | Paragraph 2 | Paragraph 3 | Tone alignment | Input-output correlation | Median time of a pass |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-24 | `9fd5708` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.848 | 0.765 | 0.630 | 0.882 | 0.022 | 0.593 | 8.7 s |
| 2026-12-24 | `9fd5708` | brief-payments | 5 of 5 | 4 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.886 | 0.709 | 0.845 | 0.759 | -0.012 | 0.530 | 12.8 s |
| 2026-12-24 | `9fd5708` | thin-description | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | none | none | none | none | 0.011 | 0.434 | 11.2 s |
| 2026-12-24 | `ec410b7` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.842 | 0.734 | 0.647 | 0.899 | 0.026 | 0.583 | 7.8 s |
| 2026-12-24 | `ec410b7` | brief-payments | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.885 | 0.704 | 0.810 | 0.834 | -0.020 | 0.559 | 13.3 s |
| 2026-12-24 | `ec410b7` | thin-description | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | none | none | none | none | 0.004 | 0.436 | 10.6 s |
| 2026-12-24 | `5018af3` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.838 | 0.765 | 0.647 | 0.899 | 0.025 | 0.583 | 10.1 s |
| 2026-12-24 | `5018af3` | brief-payments | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.877 | 0.696 | 0.822 | 0.785 | -0.013 | 0.556 | 12.2 s |
| 2026-12-24 | `5018af3` | thin-description | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | none | none | none | none | 0.000 | 0.414 | 12.6 s |

## The runs

These are the first runs kept with the helper answering: every pass asked the program's own
stand-in. Six earlier runs were removed on 2026-12-23, because every pass of each had found the
outside helper endpoint unavailable; they remain in git history up to commit `881df1c`. The
three below were made together to compare three versions of the background section on the same
tree. `thin-description` has no sample, so it has no similarity to one.

### 2026-12-24, commit `9fd5708`

The background without the industry knowledge: `src/agent/prompts/background.md` as it was at `b0027a7`, on the tree of `5018af3`. A commit made only to measure, kept on the branch `scratch/background-without-industry-knowledge`.

Run from `9fd5708` as committed, with nothing uncommitted. The helper on every pass was the program's own stand-in: `brief-operator`: the stand-in played `high-confidence`, and every pass got the treatment `known_facts`; `brief-payments`: the stand-in played `low-confidence`, and every pass got the treatment `no_hints`; `thin-description`: the stand-in played `low-confidence`, and every pass got the treatment `no_hints`.

Whole run: [`performance/runs/2026-12-24T01-14-38.046Z-9fd5708/report.md`](runs/2026-12-24T01-14-38.046Z-9fd5708/report.md), [`results.json`](runs/2026-12-24T01-14-38.046Z-9fd5708/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 16 writing calls, 16 embedding calls, 31680 input tokens, 14448 output tokens.

### 2026-12-24, commit `ec410b7`

The background with the industry knowledge in full: `src/agent/prompts/background.md` as it was at `7afc030`, on the tree of `5018af3`. A commit made only to measure, kept on the branch `scratch/background-full-industry-knowledge`.

Run from `ec410b7` as committed, with nothing uncommitted. The helper on every pass was the program's own stand-in: `brief-operator`: the stand-in played `high-confidence`, and every pass got the treatment `known_facts`; `brief-payments`: the stand-in played `low-confidence`, and every pass got the treatment `no_hints`; `thin-description`: the stand-in played `low-confidence`, and every pass got the treatment `no_hints`.

Whole run: [`performance/runs/2026-12-24T01-17-25.245Z-ec410b7/report.md`](runs/2026-12-24T01-17-25.245Z-ec410b7/report.md), [`results.json`](runs/2026-12-24T01-17-25.245Z-ec410b7/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 15 writing calls, 16 embedding calls, 52175 input tokens, 14713 output tokens.

### 2026-12-24, commit `5018af3`

The background with the industry knowledge condensed (`9a4e4cc`), after the merge that made the stand-in the helper.

Run from `5018af3` as committed, with nothing uncommitted. The helper on every pass was the program's own stand-in: `brief-operator`: the stand-in played `high-confidence`, and every pass got the treatment `known_facts`; `brief-payments`: the stand-in played `low-confidence`, and every pass got the treatment `no_hints`; `thin-description`: the stand-in played `low-confidence`, and every pass got the treatment `no_hints`.

Whole run: [`performance/runs/2026-12-24T01-11-47.396Z-5018af3/report.md`](runs/2026-12-24T01-11-47.396Z-5018af3/report.md), [`results.json`](runs/2026-12-24T01-11-47.396Z-5018af3/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 15 writing calls, 16 embedding calls, 44060 input tokens, 14666 output tokens.
