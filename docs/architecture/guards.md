# Guards

[← Architecture index](README.md)

## Purpose

`src/guards/` enforces the brief's rules for the email (`docs/challenge-brief.md`, section 6;
checklist rows C21 to C26 of `docs/challenge-criteria.md`). It takes the stream of events of one
model request, collects the model's text into a draft, and once the request has succeeded runs
every rule on the whole email. It reports what it found and does nothing more: it does not
checkpoint and does not count drafts, and no condition asks a model for anything. The plan is
`plans/12-guards.md`.

Beside the conditions, `src/guards/alignment.ts` holds the alignment score, a stub: a quick
embedding check of a finished email that returns two numbers with it and never rejects it.

The email graph runs both ([agent.md](agent.md)): the guards on every draft, and the score on the
draft that passed. What happens after a rejection is the graph's work.

## Public interface

| Name | File | What it is |
|---|---|---|
| `Guards` | `src/guards/guards.ts` | Built with a list of conditions. `check(draft, onEvent)` collects the draft, runs every condition and answers with a `GuardsReport`. |
| `DraftToCheck` | `src/guards/guards.ts` | The draft's number (given by the caller), the request's events as an async iterable, and the frame. |
| `EmailFrame`, `NO_FRAME` | `src/guards/guards.ts` | The text the program writes before and after the draft (the greeting and the sign-off), and the frame with neither. |
| `GuardsReport` | `src/guards/guards.ts` | The draft's number, the whole email checked, whether it passed, every verdict and every issue. |
| `DraftNotCompletedError` | `src/guards/guards.ts` | The request failed, or the stream ended before it succeeded; nothing was checked. Carries the reason. |
| `EmptyDraftError` | `src/guards/guards.ts` | The request succeeded with no text; an empty draft is never a pass. |
| `ConditionCouldNotRunError` | `src/guards/guards.ts` | A condition's own code raised. Names the condition, and carries the error as its cause. |
| `Condition`, `Verdict` | `src/guards/condition.ts` | A rule as code: a name, the rule in the brief's words, and an asynchronous check that is handed the whole email and the draft as the model wrote it, and answers with a verdict (the condition's name, whether it passed, its issues). |
| `WholeEmailCondition` | `src/guards/condition.ts` | A condition that reads the whole email alone; each of the brief's six is one, so each can be called with the email only. |
| `verdictOf`, `issueOf` | `src/guards/condition.ts` | Build a verdict and an issue for a condition, so every condition fills them the same way. |
| `BRIEF_CONDITIONS` | `src/guards/conditions/brief-conditions.ts` | The six conditions, in the brief's order. |
| `noSalutationInBody(sender)`, `salutationsIn(body, sender)` | `src/guards/conditions/no-salutation-in-body.ts` | Not one of the brief's six: the condition that the body the model wrote carries no greeting and no sign-off of its own, since the program adds both; and the finder it and `withSalutation` share. A salutation is told by its shape: a first line, or one of the last two, ending in a comma, or a last line that is the sender's name. Each one found is an issue quoting its line. |
| `sentencesOf`, `firstWordForComparisonOf`, `isKnownPrefix`, `KNOWN_PREFIXES` | `src/guards/sentences.ts` | The one definition of a sentence that the conditions share. A word is as [text.md](text.md) defines it. |
| `scoreAlignment(embedder, email)` | `src/guards/alignment.ts` | The alignment score of a finished email: answers with an `AlignmentScore`. Raises `EmptyBodyError` for a body that is empty or only spaces. |
| `FinishedEmailToScore` | `src/guards/alignment.ts` | The body (without the greeting and sign-off), the `tone` segment's text the model was given, the other tone's text, and the `company_info` segment's text. |
| `AlignmentScore` | `src/guards/alignment.ts` | Either scored (`toneAlignment`, `inputOutputCorrelation`, `embeddingModel`) or unavailable (`reason`). |
| `Embedder` | `src/guards/alignment.ts` | What the score needs of the model request handler: `embed(texts, listeners?)`, the listeners as the handler takes them, so a caller can keep a record of the call. |

## How it works

**Checking one draft.** `check` reads the events in order. The first token emits guards
streaming; every token's text is kept. Request succeeded ends the reading: guards checking is
emitted, the frame's opening, the draft and the frame's closing are joined, each on a line of its
own, and every condition is started at once on that whole email, with the draft as the model wrote
it beside it, and awaited together. Every issue
of every condition is collected, in the order of the list, and guards reject (carrying them all)
or guards pass is emitted. Checking starts at request succeeded and at no other moment.

A draft that does not complete is never checked, and neither reject nor pass is emitted for it:

- request failed raises `DraftNotCompletedError` with the request's reason;
- a stream that ends without request succeeded raises `DraftNotCompletedError`;
- an error raised by the stream itself (the handler's failure, carrying its attempts) passes
  through unchanged.

A condition that raises fails the check with `ConditionCouldNotRunError`; it is never counted as
a pass.

**Sentences and words** (`src/guards/sentences.ts`). A sentence ends at a full stop, a question
mark or an exclamation mark followed by a space, a new line or the end of the email, and at every
new line. The full stop after a known prefix (Mr., Mrs., Ms., Dr., Prof., Sr., Jr., St., in any
capitals) does not end one; an abbreviation not on that list does. A full stop inside a number,
such as 3.5, is not followed by a space and does not end one. An empty line is not a sentence.
A word is a string broken by spaces, so a hyphenated word is one word. Two rules compare the
first words of sentences: they compare them in lower case and without the punctuation around
them, so "Furthermore," is the word furthermore.

**The alignment score** (`src/guards/alignment.ts`). One embeddings request, through the model
request handler, with four texts in this order: the body, the tone asked for, the other tone, the
company's details. From the four vectors, with `cosineSimilarity` of `src/similarity/cosine.ts`: tone
alignment is the body's similarity to the tone asked for minus its similarity to the other tone;
input-output correlation is its similarity to the company's details. When the request fails after
the handler's retries, the failure is caught and returned as unavailable with its message,
because the owner ruled the score does not gate; this is the one place in the package where a
failure becomes a value. Nothing is rejected on either number.

**The six conditions**, one file each under `src/guards/conditions/`:

| File | Fails when | The issue's excerpt |
|---|---|---|
| `no-em-dash.ts` | a sentence holds an em dash (U+2014); a hyphen and an en dash pass | each sentence holding one |
| `no-banned-opener.ts` | a sentence's first word is furthermore or additionally | each such sentence |
| `no-fantastic.ts` | the word fantastic appears, in any capitals, as a word of its own (so "fantastically" passes and "fantastic!" fails) | each sentence holding it |
| `one-exclamation-mark.ts` | the email holds more than one exclamation mark | one issue: every sentence holding one, a line each, with the count |
| `no-repeated-first-word.ts` | two consecutive sentences start with the same word | one issue per pair: both sentences, a line each |
| `no-long-sentence.ts` | a sentence has more than 30 words | each such sentence, with its count |

Adding a rule is adding a file and listing it in `brief-conditions.ts`; `Guards` does not change.
A condition imports no model package and makes no request.

## Uses

- [Events](events.md): the request's events it reads, and the guards' event names, events and
  issue type it emits.
- [Similarity](similarity.md): `cosineSimilarity`, for the alignment score.
- [Text](text.md): `wordsOf`, the one definition of a word.
- [Model](model.md): the `ModelEmbeddings` answer and the `EmbeddingListeners`
  (`src/model/embeddings.ts`) of the handler's `embed(texts, listeners?)`, for the alignment score.
  It imports no model package.

## Used by

- [The agent](agent.md): the email graph's guards step checks every draft with the brief's six and
  `noSalutationInBody`, handing it the draft's kept stream and the greeting and sign-off as the
  frame; its alignment step calls `scoreAlignment` for the draft that passed.
  `src/agent/salutation.ts` refuses a body with `salutationsIn`, and tells a title before the
  recipient's name with `isKnownPrefix` (`src/guards/sentences.ts`).
- [The command line](cli.md): `src/cli/email-outcome.ts` prints the score and a condition's failure.
- [The smoke suite](evals.md) runs the conditions and `scoreAlignment` on every pass.

## Configuration and data

The alignment score's embedding model is whichever the handler's providers offer for embedding,
set by `OPENAI_EMBEDDING_MODEL` (`text-embedding-3-small` by default); the score names the model
that answered. It stores nothing.

The conditions have none. The limits it enforces (one exclamation mark, 30 words) are named constants in their
condition's file, as the brief fixes them.
