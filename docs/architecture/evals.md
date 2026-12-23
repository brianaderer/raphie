# Score arithmetic

[← Architecture index](README.md)

## Purpose

`src/evals/` holds the arithmetic of the scores in `plans/15-smoke-and-evals.md`, as plain code
with no model in it: the cosine similarity of two vectors, and the aggregate of one case's runs.
It lives under `src/` so that the guards' alignment score (`plans/12-guards.md`) and the smoke
suite can compute their scores with the same code. Nothing calls it yet.

## Public interface

| Name | File | What it does |
|---|---|---|
| `cosineSimilarity(first, second)` | `src/evals/cosine.ts` | The cosine of the angle between two vectors: 1 the same direction, 0 at right angles, minus 1 opposite. |
| `VectorLengthsDifferError`, `ZeroVectorError` | `src/evals/cosine.ts` | Raised for two vectors of different lengths, and for a vector of zero length (an empty one included), which has no direction. |
| `figuresOf(values)` | `src/evals/aggregate.ts` | A score's `ScoreFigures` over a list of values: the median, the lowest, the highest and the interquartile range. |
| `aggregateOf(runs)` | `src/evals/aggregate.ts` | A case's `CaseAggregate` over its `RunOutcome`s: the number of runs, the share that produced an email, the share whose first draft passed, and each score's figures. |
| `NoValuesError` | `src/evals/aggregate.ts` | Raised for figures of no values, or an aggregate of no runs. |
| `RunOutcome`, `ScoreFigures`, `CaseAggregate` | `src/evals/aggregate.ts` | What the aggregate needs of a run (each draft's guard verdict, and its scores by name), and what it answers. |

## How it works

**Cosine similarity** is the dot product over the product of the two lengths. Vectors of different
lengths are refused rather than compared, since they come from different models or settings and
the number would mean nothing.

**A run produced an email** when any of its drafts passed the guards, and **passed at the first
draft** only when its first did, so a run whose second draft passed counts in the first share and
not the second. A run with no drafts (the model failed) counts in both shares as not passing.

**A score's figures** are taken over only the runs that have that score. A run with no scores (its
embedding call failed) still counts in the shares. The quartiles, and so the median and the
interquartile range, are by linear interpolation between the two nearest ranks, the method most
statistics tools use by default.

Not built: the aggregate's other measures in the plan (how often each guard rejected, each other
check's share, the time and spend per run), the scores that use these functions, and the reading
of a suite run against its baseline.

## Uses

Nothing outside itself.

## Used by

- [The guards](guards.md): the alignment score (`src/guards/alignment.ts`) takes its two numbers
  with `cosineSimilarity`.

The tests are in `tests/evals/`.

## Configuration and data

None.
