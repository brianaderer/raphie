# Similarity

[← Architecture index](README.md) · Plan: [plans/15-smoke-and-evals.md](../../plans/15-smoke-and-evals.md)

## Purpose

`src/similarity/cosine.ts` gives the cosine similarity of two vectors. Both the guards, which
run on every email, and the smoke suite, which is tooling, compute their scores with it, so it
sits in a module of its own that either may import and that imports neither.

## Public interface

| Name | File | What it does |
|---|---|---|
| `cosineSimilarity(first, second)` | `src/similarity/cosine.ts` | The cosine of the angle between two vectors: 1 when they point the same way, 0 at right angles, minus 1 when opposite. |
| `VectorLengthsDifferError` | `src/similarity/cosine.ts` | Raised for two vectors of different lengths, which come from different models or settings. |
| `ZeroVectorError` | `src/similarity/cosine.ts` | Raised for a vector of zero length, an empty one included: it has no direction. |

## How it works

The dot product of the two vectors over the product of their lengths. Nothing is rounded and
nothing is remembered.

## Uses

Nothing in the project and no package.

## Used by

- [The guards](guards.md): the alignment score (`src/guards/alignment.ts`) takes its two numbers
  with `cosineSimilarity`.
- [The smoke suite](evals.md): `src/evals/scores.ts`, for an email's similarity to its case's
  sample.
- `tests/similarity/cosine.test.ts`.

## Configuration and data

None. It reads no setting and stores nothing.
