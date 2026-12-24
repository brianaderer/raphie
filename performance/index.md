# Smoke suite runs kept

Each row is one case of one run of the smoke suite (`npm run smoke`, `plans/15-smoke-and-evals.md`)
on a live model, pinned to the commit whose prompt and code it measured and to the day it ran.
In the order of the prompt's history, oldest prompt first; a new run is added at the bottom. The scores are medians over the run's passes.
How to read them, and what they cannot tell, is in [README.md](README.md).

| Date | Commit | Case | Email produced | First draft passed the guards | Three paragraphs | Ends on a question | Every check passed | Similarity to the brief's sample | Paragraph 1 | Paragraph 2 | Paragraph 3 | Tone alignment | Input-output correlation | Median time of a pass |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

## The runs

None is kept yet. The six runs made on 2026-12-23 and 2026-12-24 were removed on 2026-12-23:
every pass of every one of them called the real helper endpoint, which answered 503 to every
request, so each email was written without the helper's hints and none of them measured the
tool working as designed. They remain in git history up to commit `881df1c`.
