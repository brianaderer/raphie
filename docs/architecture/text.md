# Text

[← Architecture index](README.md) · Plan: [plans/12-guards.md](../../plans/12-guards.md)

## Purpose

`src/text/words.ts` holds the one definition of a word. The guards' conditions, the greeting and
the database's word count of a stored email all need it, so it sits in a module of its own that
each may import and that imports none of them.

## Public interface

| Name | File | What it does |
|---|---|---|
| `wordsOf(text)` | `src/text/words.ts` | The words of a text, in order: whatever stands between spaces, line ends included. A hyphenated word is one word, and a dash standing alone is one too. |

## How it works

The text is split at every run of white space, and the empty pieces at its ends are dropped.

## Uses

Nothing in the project and no package.

## Used by

- [The guards](guards.md): `src/guards/sentences.ts`, for a sentence's first and last word, and
  `src/guards/conditions/no-long-sentence.ts`, for a sentence's length.
- [The agent](agent.md): `src/agent/salutation.ts`, to tell a title from a name.
- [The database](database.md): `src/database/recorder.ts`, for a stored email's word count.
- `tests/text/words.test.ts`.

## Configuration and data

None. It reads no setting and stores nothing.
