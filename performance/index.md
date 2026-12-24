# Smoke suite runs kept

Each row is one case of one run of the smoke suite (`npm run smoke`, `plans/15-smoke-and-evals.md`)
on a live model, pinned to the commit whose prompt and code it measured and to the day it ran.
In the order of the prompt's history, oldest prompt first; a new run is added at the bottom. The scores are medians over the run's passes.
How to read them, and what they cannot tell, is in [README.md](README.md).

| Date | Commit | Case | Email produced | First draft passed the guards | Three paragraphs | Ends on a question | Every check passed | Similarity to the brief's sample | Paragraph 1 | Paragraph 2 | Paragraph 3 | Tone alignment | Input-output correlation | Median time of a pass |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-23 | `ac74ee2` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.791 | 0.633 | 0.584 | 0.432 | 0.148 | 0.584 | 9.2 s |
| 2026-12-23 | `ac74ee2` | brief-payments | 5 of 5 | 5 of 5 | 0 of 5 | 0 of 5 | 0 of 5 | 0.864 | none | none | none | -0.127 | 0.585 | 21.2 s |
| 2026-12-23 | `ca0ea25` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.797 | 0.755 | 0.654 | 0.483 | 0.162 | 0.573 | 10.3 s |
| 2026-12-23 | `ca0ea25` | brief-payments | 5 of 5 | 5 of 5 | 5 of 5 | 1 of 5 | 1 of 5 | 0.855 | 0.710 | 0.852 | 0.532 | -0.141 | 0.561 | 13.8 s |
| 2026-12-23 | `02a6bfb` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.802 | 0.750 | 0.555 | 0.549 | 0.110 | 0.566 | 10.5 s |
| 2026-12-23 | `02a6bfb` | brief-payments | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.870 | 0.698 | 0.838 | 0.632 | -0.101 | 0.568 | 10.7 s |
| 2026-12-24 | `01f0a77` | brief-operator | 5 of 5 | 4 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.850 | 0.768 | 0.590 | 0.899 | 0.021 | 0.565 | 10.9 s |
| 2026-12-24 | `01f0a77` | brief-payments | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.892 | 0.732 | 0.808 | 0.765 | -0.008 | 0.552 | 24.4 s |
| 2026-12-24 | `7afc030` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.843 | 0.759 | 0.633 | 0.863 | 0.027 | 0.551 | 10.8 s |
| 2026-12-24 | `7afc030` | brief-payments | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.885 | 0.731 | 0.820 | 0.781 | -0.015 | 0.548 | 15.8 s |
| 2026-12-24 | `9a4e4cc` | brief-operator | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.822 | 0.764 | 0.563 | 0.899 | 0.023 | 0.550 | 13.1 s |
| 2026-12-24 | `9a4e4cc` | brief-payments | 5 of 5 | 4 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 0.874 | 0.696 | 0.825 | 0.732 | -0.013 | 0.545 | 15.4 s |

## The runs

### 2026-12-23, commit `ac74ee2`

The prompt before the three-paragraph form: the task text said "two or three paragraphs".

Run from the code of `ca0ea25` with only the prompt put back to its state at `ac74ee2` (the old task text, and no `email_form` segment), so the two runs differ in the prompt alone. The results file names `ca0ea25` because that was the commit checked out.

Whole run: [`performance/runs/2026-12-23T23-27-16.250Z-ac74ee2/report.md`](runs/2026-12-23T23-27-16.250Z-ac74ee2/report.md), [`results.json`](runs/2026-12-23T23-27-16.250Z-ac74ee2/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 10 writing calls, 11 embedding calls, 17385 input tokens, 7036 output tokens.


### 2026-12-23, commit `ca0ea25`

The `email_form` segment: three paragraphs, each with one job (prompt change `48d0136`).

Run from `ca0ea25` as committed.

Whole run: [`performance/runs/2026-12-23T23-24-52.799Z-ca0ea25/report.md`](runs/2026-12-23T23-24-52.799Z-ca0ea25/report.md), [`results.json`](runs/2026-12-23T23-24-52.799Z-ca0ea25/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 10 writing calls, 11 embedding calls, 18485 input tokens, 7472 output tokens.


### 2026-12-23, commit `02a6bfb`

The closing paragraph refined: one question that names neither Raphie nor the company; the warm tone asks "in a question that carries no pressure".

Run from `7db2c82` with the refined wording not yet committed; `02a6bfb` is the commit that holds exactly that wording. The results file names `7db2c82`.

Whole run: [`performance/runs/2026-12-23T23-39-37.319Z-02a6bfb/report.md`](runs/2026-12-23T23-39-37.319Z-02a6bfb/report.md), [`results.json`](runs/2026-12-23T23-39-37.319Z-02a6bfb/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 10 writing calls, 11 embedding calls, 18840 input tokens, 7626 output tokens.

### 2026-12-24, commit `01f0a77`

The closing paragraph reworded after a prompt review: it asks whether the offer as a whole is worth the reader's time and repeats none of the email's details; the direct tone gives how long the call takes, the warm tone presents it as informal and names the result for the reader's team.

Run from `01f0a77` as committed, with nothing uncommitted. One first draft on `brief-operator` was rejected by the guards and rewritten.

Whole run: [`performance/runs/2026-12-24T00-13-03.276Z-01f0a77/report.md`](runs/2026-12-24T00-13-03.276Z-01f0a77/report.md), [`results.json`](runs/2026-12-24T00-13-03.276Z-01f0a77/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 11 writing calls, 11 embedding calls, 21707 input tokens, 8924 output tokens.

### 2026-12-24, commit `7afc030`

The background section gained researched knowledge of the betting industry (`33f5f21`, merged in `7afc030`); nothing else in the prompt changed since `01f0a77`.

Run from `7afc030` as committed, with nothing uncommitted. The prompt is longer: the run sent 34670 input tokens where the run before sent 21707.

Whole run: [`performance/runs/2026-12-24T00-34-02.633Z-7afc030/report.md`](runs/2026-12-24T00-34-02.633Z-7afc030/report.md), [`results.json`](runs/2026-12-24T00-34-02.633Z-7afc030/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 10 writing calls, 11 embedding calls, 34670 input tokens, 8484 output tokens.

### 2026-12-24, commit `9a4e4cc`

The industry knowledge in the background section condensed from 1,605 words to 1,130 (wording proposed); nothing else changed since `7afc030`.

Run from `9a4e4cc` as committed, with nothing uncommitted.

Whole run: [`performance/runs/2026-12-24T00-41-12.180Z-9a4e4cc/report.md`](runs/2026-12-24T00-41-12.180Z-9a4e4cc/report.md), [`results.json`](runs/2026-12-24T00-41-12.180Z-9a4e4cc/results.json). 5 passes per case; writing model `gpt-5.5`, embedding model `text-embedding-3-small`; 11 writing calls, 11 embedding calls, 32458 input tokens, 11319 output tokens.
