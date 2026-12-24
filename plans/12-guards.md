# 12 — Guards

[← Index](00-index.md) · [01 Requester](01-requester.md) · [07 Agentic request handler](07-agentic-request-handler.md) · [10 Agent](10-agent.md) · [11 Checkpointer](11-checkpointer.md) · [15 Smoke and evaluation suite](15-smoke-and-evals.md) · [Open questions](90-open-questions.md)

## Goal

The brief says of its rules for the email "Enforce the following" and "must never appear"
(`docs/challenge-brief.md`, section 6). The guards package is what enforces them: the program
itself checks every draft the model writes, and a draft that breaks a rule is never shown as
the result.

The package is a wrapper around executable code. Each rule the brief lists is a **condition**:
a script that tests a draft and says whether the rule holds. The wrapper takes the model's
streamed output as its input, runs every condition once the stream has finished, and reports
where it has got to as events of its own.

A draft that passes every condition is rendered. For a draft that fails any, the guards
report the failures and do nothing more. What is done about a failure is the agentic system's
to handle, step by step, and is scoped separately (`plans/10-agent.md`).

Beside the conditions, the guards hold one check of another kind: the **alignment score**, a
quick embedding check of the finished email for alignment of tone and of content. It asks an
embedding model for vectors and reports two numbers with the email. It never rejects a draft:
the six conditions remain plain code and the only things that do. It is a stub
(`README.md` says so), and its definitions are shared with the smoke suite
(`plans/15-smoke-and-evals.md`).

## Flow

```mermaid
flowchart TD
  M[the model streams a draft] --> S[guards: status streaming; the text is collected, not rendered]
  S -- "the stream breaks off or the request fails" --> X1[no check is run; the run fails with the handler's failure, which carries the attempts]
  S -- the stream completes --> K[guards: status checking]
  K --> R[every condition is run on the whole draft, each awaited]
  R -- "a condition's script raises" --> X2[the run fails and names the condition; a check that could not run is never a pass]
  R --> V{any condition failed?}
  V -- no --> P[guards: status pass]
  P --> T[the text is rendered]
  T --> AL[alignment score: the body and the company text the model was given are embedded, through the handler]
  AL -- "the embedding call fails" --> AX[the email stands as rendered and stored; no score, and the reason, are returned with it]
  AL --> AS[tone alignment and input-output correlation are returned with the email and stored under the run key; nothing is rejected on them]
  V -- yes --> J[guards: status reject, carrying every issue]
  J --> H[the failures are reported to the agentic system; the guards' part ends here]
  H -.-> N[handled by the agentic system, to be scoped: the failure is checkpointed, and the draft goes back to the model with its issues, three drafts in all at most]
```

## Data model

**The conditions** are the six the brief lists, and no others:

| Condition | The brief's words | Checklist row |
|---|---|---|
| no em dash | "Em dashes (—)" must never appear | C21 |
| no banned opener | ""Furthermore" or "Additionally" at the start of a sentence" must never appear | C22 |
| no "fantastic" | "The word "fantastic"" must never appear | C23 |
| one exclamation mark at most | "No more than one exclamation mark in the entire email" | C24 |
| no repeated first word | "No two consecutive sentences may start with the same word" | C25 |
| no long sentence | "No single sentence may exceed 30 words" | C26 |

The checklist is `docs/challenge-criteria.md`. Its row C31, that the email must not feel
written by a machine, is a person's judgement of real emails and is not a condition.

**A condition**: a name, the rule in the brief's words, and a check. The check takes the whole
draft and returns a verdict. It is asynchronous, so the wrapper awaits it.

**A verdict**: the condition's name, whether the draft passed, and when it did not, the
**issues**: each one says which rule was broken and the part of the draft that broke it
*(the shape of an issue is proposed)*. As built, an issue carries the condition's name, the rule
in the brief's words, the excerpt (the whole sentence or sentences that broke it, one a line)
and a plain sentence on what is wrong, such as a long sentence's count of words. It is defined
in `src/events/events.ts`, because the guards reject event carries it.

**The status** of the guards on one draft, in order: streaming, checking, then reject or pass.

**The draft's number**: 1 for the model's first draft of a run, one more for each draft
written after a rejection.

**A sentence** ends at standard sentence punctuation (a full stop, a question mark or an
exclamation mark) and at a new line. **A word** is a string broken by spaces, so a hyphenated
word is one word. Three conditions depend on these, and one shared piece of code under
`src/guards/` splits a draft into sentences and words for all of them, so they cannot
disagree.

**Known prefixes are exceptions**: the full stop after a title written before a name, such as
"Mr." or "Dr.", does not end a sentence, so "Dr. Smith" stays inside its sentence. The
prefixes are held as one named list in that shared code: Mr., Mrs., Ms., Dr., Prof., Sr.,
Jr., St., matched whatever their capitals. An abbreviation that is not
a prefix, such as "Inc." or "e.g.", is not on the list and ends a sentence where it stands.

**The first word of a sentence**, for the two rules that compare first words (no banned
opener, no repeated first word), is compared in lower case and without the punctuation around
it, so "Furthermore," is the word furthermore and "Hi" matches "hi" *(proposed: the data
model defines a word but not how two words are compared)*. **The word "fantastic"** is
matched as a word of its own in any capitals: "fantastic!" and "fantastic-looking" fail,
"fantastically" passes *(proposed)*.

One consequence, stated so it is not a surprise: because a new line ends a sentence, a
greeting such as "Hi Jane," and each line of a sign-off are sentences of their own, and
their first words count for the rule against two consecutive sentences starting alike.

The punctuation ends a sentence only when a space, a new line or the end of the draft
follows it, so "3.5" is not split. Closing quotation marks and brackets straight after the
punctuation belong to the sentence they close, so a quoted sentence ends where its quotation
ends. An empty line is not a sentence. A second consequence of the
same rule: punctuation followed by a closing quotation mark or bracket, as in `"we help."`
then a space, is not followed by a space, so it does not end the sentence, and the next
sentence is joined to it.

**The alignment score** *(the arithmetic is proposed; definitions in
`plans/15-smoke-and-evals.md`, The scores)*: two numbers, each with the name of the embedding
model that produced them, or no numbers and the reason the embedding call failed.

- **tone alignment**: the cosine similarity of the body to the text of the tone asked for, minus
  its similarity to the text of the other tone. The tone texts are the two fixed texts of the
  prompt's `tone` segment (`plans/10-agent.md`). Positive means nearer the tone asked for.
- **input-output correlation**: the cosine similarity of the body to the text of the prompt's
  `company_info` segment, as the model was given it. Higher means the email is about the company
  it was told about.

The **body** is what the model wrote, without the greeting and sign-off the program adds; the
sign-off differs by tone and would otherwise be measured. An embedding mostly says what a text is
about, so tone alignment is a weak signal; neither number is read against a fixed bar.

## Edge contracts

**The package** (`src/guards/`) *(file layout proposed)*: one file per condition under
`src/guards/conditions/`, each exporting one condition, and the wrapper beside them. A
condition is plain code: it imports no model package and makes no request. Adding a rule is
adding a file and listing it; the wrapper does not change. *(Proposed, as built: a condition is handed
the whole email and, beside it, the draft as the model wrote it; the brief's six read the whole
email alone. A seventh condition, `no salutation in the body`, reads the draft alone and rejects a
body that carries its own greeting or sign-off, since the program adds both
(`plans/10-agent.md`, The salutation). It is not one of the brief's rules and is not in the
brief's list; the email graph runs it with them.)* The alignment score is not a
condition and is not listed with them *(proposed: `src/guards/alignment/`; as built, one file,
`src/guards/alignment.ts`, which is all a stub needs)*; it reaches the
embedding model only through the agentic request handler, as every model call does
(`plans/07-agentic-request-handler.md`), so it too imports no model package.

**Input**: the stream of events of one model request, as the agentic request handler passes
it on (`plans/07-agentic-request-handler.md`): the request's status, then the model's text as
token events, then request succeeded or request failed. The wrapper collects the tokens into
the draft. It starts checking on request succeeded and at no other moment: a draft that broke
off part-way is not checked.

As built *(proposed)*, the wrapper takes the events as an async iterable, with the draft's
number and the text around the draft; turning the handler's listener into that iterable
belongs to stage 3. Request failed fails the check with the request's reason; a stream that
ends without request succeeded fails it too; an error the stream itself raises (the handler's
failure, which carries the attempts) passes through unchanged. A request that succeeds with no
text fails the check rather than passing an empty draft *(proposed; not in the plan before)*.

**Events out**: the guards emit status events of their own into the same shared, typed event
module the requester's events live in (`src/events/events.ts`; `plans/01-requester.md`,
Streaming). Four are added:

| Event | When | Carries |
|---|---|---|
| guards streaming | the first token of a draft arrives | the draft's number |
| guards checking | the stream has completed and the conditions start | the draft's number |
| guards reject | at least one condition failed | the draft's number and every issue |
| guards pass | every condition passed | the draft's number |

*(The names as written and what each carries are proposed.)* The page that describes the
events, `docs/architecture/events.md`, gains these four and their order when they are built,
and the request log records them like every other event. As built, the events are emitted to a
listener the caller hands the wrapper; nothing records or shows them until stage 3 attaches the
guards to a step.

**Checking**: every condition is run on every draft, each awaited, and every issue is
collected. A draft that breaks three rules is returned with all three, so the model is not
sent round once per rule. *(Proposed: the conditions are started together and awaited
together; none depends on another.)*

**What a person sees**: while a draft is being written and checked, the command line shows
the guards' status, not the draft's text. The text is rendered once, when the guards pass.
This replaces showing a model's text as it arrives, for any step that is guarded; the hello
step of `plans/10-agent.md` is not guarded and prints as it does now.

**The greeting and the sign-off** are added by the program and not written by the model
(`plans/10-agent.md`). *(Proposed: the agent hands them to the guards with the stream, and the
conditions run on the whole email, so the count of exclamation marks and the rule against two
consecutive sentences starting alike cover the text a person will see.)* As built, the wrapper
is handed an opening and a closing with the stream, joins the opening, the draft and the
closing with a new line between each part that is not empty, and runs the conditions on that
whole. The greeting itself is not built here.

**What the guards hand back**: the verdicts, and on a rejection every issue. The guards
report; they do not checkpoint and do not count drafts. The conditions ask no model for
anything. The alignment score asks the embedding model for vectors, once per run, and nothing
else.

**The alignment score** *(proposed, as the simplest stub that meets the decisions)*:

- it runs once per run, after the draft that passed every condition is rendered; never on a
  rejected draft;
- one embedding request, through the handler, with four inputs in this order: the body, the
  text of the tone asked for, the text of the other tone, and the `company_info` text
  *(proposed, as built; the plan before had two inputs and the tone texts' vectors kept, keyed
  by the embedding model and a hash of the text, and computed again when either changes. Keeping
  them needs a store the stub does not have; embedding the two short tone texts each run costs
  about a hundred more input tokens, a few millionths of a cent, and the smoke suite's reference
  vectors (`plans/15-smoke-and-evals.md`) can still keep them later)*;
- the embedding model is the tool's one embedding model, set by `OPENAI_EMBEDDING_MODEL`,
  `text-embedding-3-small` by default;
- the two numbers are returned with the email, shown on a line after it, and stored under the
  run key; the embedding call is stored whole, like every call (`plans/09-database.md`,
  `plans/11-checkpointer.md`);
- nothing is rejected on them, whatever their value;
- when the embedding call fails after the requester's retries, the email is still returned and
  stored, with no numbers and the reason; the run succeeds;
- cost: one request per run, about 350 input tokens, at $0.02 per million tokens for the
  recommended model, under a thousandth of a cent; time: one round trip, not measured, after the
  email is shown, so the person does not wait for the email.
- two events are added *(names proposed)*: alignment scored, carrying both numbers and the
  model; alignment unavailable, carrying the reason.

**What the agentic system does with a rejection** is scoped as the next step and will be
recorded in `plans/10-agent.md` and `plans/11-checkpointer.md`. Already decided, and carried
out there, not in this package:

- the failure is checkpointed;
- the draft is returned to the agent with a prompt addendum showing the streamed response
  and the issues, and asking the model to fix them and stream again;
- at most three drafts are written in all, the first and two rewrites; the number is set by
  an environment variable *(name proposed: `GUARDS_MAX_DRAFTS`)*, 3 by default;
- an email that breaks a rule is never output as the result, including after the last
  rewrite (`docs/challenge-criteria.md`).

**A condition that raises** is an error in the program, not a verdict. The run fails and
names the condition. It is never counted as a pass.

## Tests

Written first. The conditions and the wrapper need no service and no database.

`tests/guards/conditions/`, one file per condition, each proving the boundary:

- `no-em-dash.test.ts`: a draft with an em dash fails and the issue names where; a hyphen and
  an en dash pass.
- `no-banned-opener.test.ts`: "Furthermore" and "Additionally" at the start of a sentence
  fail, whatever their capitals; either word inside a sentence passes; the first sentence of
  the draft and the first of a paragraph are both starts.
- `no-fantastic.test.ts`: the word fails, whatever its capitals; a draft without it passes.
- `one-exclamation-mark.test.ts`: none passes, one passes, two fail.
- `no-repeated-first-word.test.ts`: two consecutive sentences starting with the same word
  fail, whatever its capitals; the same word starting the first and third sentences passes.
- `no-long-sentence.test.ts`: a sentence of 30 words passes; one of 31 fails, and the issue
  gives the sentence and its count.

`tests/guards/sentences.test.ts`:

- a full stop, a question mark and an exclamation mark each end a sentence;
- a new line ends a sentence: a greeting line and the line after it are two sentences;
- an empty line is not a sentence;
- the full stop after each known prefix does not end a sentence, whatever its capitals;
- the full stop after an abbreviation that is not on the list does;
- a full stop inside a number does not end a sentence;
- words are counted by spaces: a hyphenated word is one word.

`tests/guards/guards.test.ts`:

- for a passing draft the events are, in order: guards streaming, guards checking, guards
  pass;
- for a failing draft the last is guards reject, and it carries every issue of every failed
  condition, not only the first;
- checking does not start before the stream completes: no condition is called while tokens
  are still arriving;
- a stream that breaks off is not checked, and no reject or pass is emitted;
- every condition is called exactly once per draft;
- a condition that raises fails the run with that condition's name, and no pass is emitted;
- a condition that answers late is waited for.

`tests/guards/alignment.test.ts`, offline, against a local server speaking the embeddings
wire format:

- for a passing email, one embedding request is made, through the handler, holding the body
  and the `company_info` text, and not the greeting or the sign-off;
- tone alignment is the similarity to the chosen tone's vector minus the other's, and input-output
  correlation the similarity to the `company_info` vector, both returned with the email;
- a rejected draft makes no embedding request;
- an embedding service that fails on every attempt leaves the email returned and stored, with no
  numbers and the reason, and the run succeeded;
- a very low score rejects nothing: the email is returned;
- the embedding call is in the request log, the tally and before the alerter.
- the embedding call is stored under the run and the step `alignment`, one row per attempt,
  answered or failed, the body as sent and the answer whole (`tests/agent/email-graph.test.ts`).

The tests of what follows a rejection (the checkpoint, the addendum, the limit of three
drafts, that only a passing draft is rendered) belong to the agentic system and are written
when that step is scoped.

## Rollout

1. The sentence splitting and the six conditions, each from its failing test. Needs nothing
   else in the tool.
2. The wrapper and the four events, with `docs/architecture/events.md` brought from "planned"
   to "built".
3. The guards attached to a step of the graph, and the handling of a rejection. After the
   agentic system's handling is scoped.
4. The alignment score, as a stub. After the handler can make an embedding call
   (`plans/15-smoke-and-evals.md`, Rollout 1).

## Open in this plan

Nothing is logged as open. The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: A closing quotation mark or bracket straight after sentence punctuation belongs
  to the sentence it closes, and the sentence ends after it.
- 2026-12-23: OPEN-45: the embedding model for the alignment score is `text-embedding-3-small`.
- 2026-12-23: The tool needs an embedding model, and the same one serves the alignment score
  and the smoke suite (`plans/15-smoke-and-evals.md`).
- 2026-12-23: The alignment score is a stub, and `README.md` says so.
- 2026-12-23: One way to measure alignment, open to better: alignment with the tone asked for,
  and correlation between what went into the prompt and what came out. Kept simple.
- 2026-12-23: The guards gain a quick embedding check of each finished email for alignment of
  tone and of content. Its score is returned with the finished email and does not gate: no
  email is rejected on it for now. This replaces the earlier statement that no guard asks a
  model, for this one check only. The six conditions stay plain code, ask no model, and are
  the only things that reject a draft.
- 2026-12-23 *(superseded by the entry above, for the alignment score only)*: A guard does not
  ask a model: a condition is code. (Recorded first in the change log entry that replaced the
  stub, below.)
- 2026-12-23: The known prefixes are Mr., Mrs., Ms., Dr., Prof., Sr., Jr. and St., matched
  whatever their capitals. Sentence punctuation ends a sentence only when a space, a new line
  or the end of the draft follows it. An empty line is not a sentence.
- 2026-12-23: A new line ends a sentence, as sentence punctuation does. Known prefixes such
  as "Mr." and "Dr." are exceptions: the full stop after one does not end a sentence. This
  adds to the definition of a sentence below.
- 2026-12-23: OPEN-31: a word is a string broken by spaces. A sentence is text with standard
  sentence punctuation at its end.
- 2026-12-23: OPEN-30: at most three drafts are written, and the number is set by an
  environment variable.
- 2026-12-23: The guards only report failures. Handling a failure is the agentic system's
  work, done step by step there, and is scoped as the next step. The checkpoint, the return
  of the draft and the limit on drafts decided below are carried out by the agentic system,
  not by this package.
- 2026-12-23: While a draft is written and checked, the person is shown the guards' status
  and not the draft's text. The text is shown once, when the guards pass.
- 2026-12-23: `docs/architecture/events.md` is edited to list the guards' events.
- 2026-12-23: The guards package is a wrapper around executable code: one script per
  condition, each testing the model's output for that condition. The conditions are the ones
  the brief lists.
- 2026-12-23: The package takes the streamed model output as its input and emits events of
  its own for its status: streaming, checking, then reject or pass. The events page is
  updated with them.
- 2026-12-23: Checking begins when streaming completes. Each condition is run with
  async/await.
- 2026-12-23: When every condition passes, the text is rendered.
- 2026-12-23: A failure is checkpointed and returned to the agent with a prompt addendum
  showing the streamed response and the issues, and asking the model to fix them and stream
  again.
- 2026-12-23: There will be a guards module. It is not built yet; it hooks in at the
  checkpointer.

## Change log

- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/guards/` holds the sentence splitting, the brief's six conditions, the condition against a greeting in the body, the wrapper with its events and the alignment score; the email graph runs them on every draft; `tests/guards/` passes. OPEN-50, the score's embeddings request not being stored, stays open under plate 09. Items marked proposed in this plate were built as written and stand as built.
- 2026-12-24: A move with no change in behaviour, in the commit that adds this entry:
  `cosineSimilarity` moved from `src/evals/cosine.ts` to `src/similarity/cosine.ts`, so
  `src/guards/alignment.ts` no longer imports the smoke suite's module.
- 2026-12-23: Built, in the commit that adds this entry: the embeddings call stored under the run
  (OPEN-50). The handler's embeddings request hands its finished call to an `onCallFinished`
  listener as a completion does (`src/model/handler.ts`); the `alignment` step stores it with
  `storeModelCall` under the run and the step `alignment` (`src/agent/email-steps.ts`), every
  attempt, answered or failed, with no secret, by the recorder's own guards. The `Embedder` of
  `src/guards/alignment.ts` takes the handler's listeners. Tests in
  `tests/agent/email-graph.test.ts` and `tests/model/handler-embeddings.test.ts`. Still not
  built: the two alignment events and the guards' events in the request log.
- 2026-12-23: Where this plate stands now that the email line is merged (`e41d42d`): stages 1 to 3
  are built. The brief's six conditions and the wrapper (`552b37a`, `6c967d1`), the condition
  against a greeting or sign-off in the body (`e58f8de`), the guards as a step of the email graph
  with a rejected draft sent back (`2ae906b`), and the alignment score (`22d7435`), called by the
  graph (`5b6bf2c`) and shown by `write-email` (`85f3d77`). The older entries below that say
  nothing of this plate is built describe the time before those commits. Still not built: the two
  alignment events, the embeddings call stored under the run, and the guards' events in the
  request log.
- 2026-12-23: Built on branch `build/write-email`, in the commit that adds this entry, as the owner
  ruled that a body with its own greeting or sign-off should be rejected by the guards where
  possible: `src/guards/conditions/no-salutation-in-body.ts`, which reads the draft as the model
  wrote it; `Condition.check` is handed that draft beside the whole email, and the six declare
  themselves `WholeEmailCondition`, a condition that reads the whole email alone, so their code
  and tests are unchanged; `src/guards/guards.ts` passes the draft. The email graph runs the
  condition with the brief's six. Tests in `tests/guards/conditions/no-salutation-in-body.test.ts`
  and `tests/guards/guards.test.ts`.
- 2026-12-23: Built on branch `build/write-email`, in the commit that adds this entry: the graph
  calls the alignment score after the guards pass, as a step of its own (`alignment`,
  `src/agent/email-steps.ts`), with the body, the text of the tone asked for, the text of the other
  tone and the `company_info` text the model was given; the score, or no score and why, is kept in
  the run's state, so it is checkpointed with the run and a finished run run again returns it
  without a new request, and it is returned with the email. Tests in
  `tests/agent/email-graph.test.ts` (both numbers returned; the four texts sent; no request for a
  rejected draft or when every draft is rejected; a failed request leaves the email and the run
  succeeded) and `tests/agent/email-checkpoints.test.ts`. Not built: the two alignment events, and
  the embeddings call stored as a row under the run (the handler's embeddings request has no
  hook for a finished call yet).
- 2026-12-23: Stage 3 built (`plans/10-agent.md`, 2ae906b): the guards are a step of the email
  graph, handed a replay of the draft's stream kept in the state, with the greeting and the
  sign-off as the frame; their four events reach the caller's listener; a rejection is
  checkpointed and sent back to the prompt, up to `GUARDS_MAX_DRAFTS` drafts. The request log does
  not record the guards' events yet.
- 2026-12-23: Built, in commit 22d7435: the alignment score's arithmetic and its one request, as
  a function the graph is to call (`src/guards/alignment.ts`), from the failing tests in
  `tests/guards/alignment.test.ts`, which run through the real handler against a local server
  answering in OpenAI's embeddings shape (`tests/support/alignment-embeddings-server.ts`). It
  takes the body, the two tone texts and the `company_info` text, and returns both numbers with
  the embedding model's name, or no numbers and the reason when the request fails after its
  retries; an empty body raises. The request's four inputs and the single file are written into
  the edge contracts as proposed. Not built: the call from the graph after the guards pass, the
  line shown after the email, storing the numbers under the run key, the two alignment events,
  and the plan's tests that need the graph (no request for a rejected draft, the email returned
  and stored when the request fails).
- 2026-12-23: The splitter ends a sentence after closing quotation marks and brackets that
  follow its punctuation. Built with its tests in `868dd4e`.
- 2026-12-23: Built stages 1 and 2: the shared sentence and word splitting
  (`src/guards/sentences.ts`, commit 864c298); the six conditions, one file each under
  `src/guards/conditions/`, and the issue type (commit 552b37a); the wrapper
  (`src/guards/guards.ts`), the list of the brief's conditions and the four guards events in
  `src/events/events.ts` (commit 6c967d1). `docs/architecture/events.md`
  brought from planned to built, and `docs/architecture/guards.md` added. Recorded how the
  build fills what the plan left open: the shape of an issue, how first words are compared,
  how "fantastic" is matched, the input as an async iterable, the failure of a draft with no
  text, how the opening and closing are joined to the draft, and that nothing records or shows
  the events until stage 3; and a consequence of the sentence rule for closing quotation marks.
- 2026-12-23: OPEN-45 resolved.
- 2026-12-23: The alignment score added to the goal, the flow, the data model, the edge
  contracts, the tests and the rollout, as a stub that rejects nothing; the statement that no
  guard asks a model is superseded for it alone. Not built. OPEN-45 logged.
- 2026-12-23: The design in the entries below reached this line of history in `7df169a`, which
  changed no code. Nothing of this plate is built.
- 2026-12-23: Brought onto the build line. This plate's questions are renumbered so they do
  not collide with other branches: OPEN-21 became OPEN-30 and OPEN-22 became OPEN-31.
- 2026-12-23: Noted that the greeting and the sign-off come from the program, and proposed
  that the conditions run on the whole email.
- 2026-12-23: The list of prefixes and the two finishing points of the sentence rule signed
  off; their *(proposed)* marks removed.
- 2026-12-23: The sentence rule changed: a new line ends a sentence, and the full stop after
  a known prefix does not. The two consequences recorded before (a greeting joined to the
  sentence after it, and "Dr. Smith" ending a sentence) no longer hold and are replaced.
- 2026-12-23: The handling of a rejection moved out of this plate's contracts and tests: the
  guards report and stop. OPEN-30 and OPEN-31 resolved; the sentence and word rules written
  into the data model with their consequences. `docs/architecture/events.md` gained the four
  guards events, marked as planned.
- 2026-12-23: The stub replaced by the design: the six conditions, the status events, the
  check on completion of the stream, and the return of a rejected draft to the agent. The
  three points the stub listed as not designed are now settled or logged: which guards exist
  (the brief's six), what a failure leads to (back to the model; the limit is OPEN-30), and
  whether a guard asks a model (it does not: a condition is code; *superseded for the
  alignment score, see Decided*). Nothing of this plate is built.
- 2026-12-23: Stub written.
