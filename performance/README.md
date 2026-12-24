# Performance

A record of how the tool's emails scored over time. Each entry is one run of the smoke suite
(`npm run smoke`) on a live model, kept whole and pinned to the commit it measured and the day
it ran, so a change to the prompt or the code can be set beside what came before it.

- [index.md](index.md): one row per case per run, with its commit, its date and its figures.
- `runs/<time the run started>-<commit>/`: that run whole. `report.md` holds every email it
  produced, every draft's guard verdicts, every check and every score; `results.json` is the
  same for a program to read.

## Adding a run

The `smoke-it` skill (`.claude/skills/smoke-it/SKILL.md`) does these steps.

1. Commit the change to be measured, so there is a commit to pin the run to.
2. Run the suite on the same cases and passes as the rows it will be compared with:
   `npm run smoke -- --cases brief-operator,brief-payments --passes 5`. It needs a key, a
   spending limit and prices (`README.md`, the smoke suite's section).
3. Copy the run's folder from `evals/results/` to `performance/runs/`, named for the time it
   started and the commit's short id.
4. Add its rows to `index.md`, and a paragraph under "The runs" saying what changed since the
   last entry. If the run was made from a working tree that differs from the commit named, say
   exactly how.
5. To set two runs side by side: `npm run smoke:compare -- performance/runs/<a> performance/runs/<b>`.

## Reading the figures

- The shares (email produced, first draft passed the guards, three paragraphs, ends on a
  question, every check passed) are counts of passes and mean what they say.
- The scores are cosine similarities between embeddings (`plans/15-smoke-and-evals.md`, The
  scores). They say what a text is about far more than how it sounds or whether it is any good.
- Five passes show a large change, such as every email gaining or losing a paragraph. They do
  not support reading small differences between two medians.
- A short paragraph scores low against anything. The brief's own two closing paragraphs score
  0.578 against each other, so a closing paragraph near that figure is near the most the
  measure gives.
- The dollar figures inside the reports were computed from a guessed price for the writing
  model and are not costs. The token counts are real.
- Every run so far was made while the real helper endpoint answered 503 to every request, so
  every email in them was written without the helper's hints. Since the change that ends a run
  when the helper fails (`plans/10-agent.md`, decided 2026-12-23), the tool no longer writes
  such an email: a suite run against the real endpoint, while it answers as it does today,
  ends every pass with no email, and the runs above cannot be repeated on a later commit
  without a helper that answers (`plans/90-open-questions.md`, OPEN-48).

This is a first version, kept by hand. A fuller one would have the suite write the entry
itself and refuse a run from a working tree that differs from its commit.
