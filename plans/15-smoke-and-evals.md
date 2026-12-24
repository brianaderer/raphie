# 15 — Smoke and evaluation suite (DRAFT)

[← Index](00-index.md) · [07 Agentic request handler](07-agentic-request-handler.md) · [09 Database](09-database.md) · [10 Agent](10-agent.md) · [11 Checkpointer](11-checkpointer.md) · [12 Guards](12-guards.md) · [Open questions](90-open-questions.md)

## Goal

A suite that runs the real email pipeline against live models, a set number of times over a set
of cases, and pins what comes out against known behaviour. It is how the project learns whether
a change to a prompt, a model or a setting has changed the emails, which `npm test` cannot show,
because `npm test` never calls a live model (`plans/07-agentic-request-handler.md`).

Each run of a case produces one email, or a failure. The suite runs every check the project has
on it, the six guards first, and computes scores from embeddings: a vector of numbers that a
model returns for a text, such that texts about related things have vectors pointing in nearly
the same direction. Two texts are compared by the cosine of the angle between their vectors,
their **cosine similarity**: 1 is the same direction, 0 is unrelated.

**Pinned against known behaviour**, in measurable terms *(the measures and the band are
proposed)*:

- for each case, a **baseline** is kept: from one accepted suite run, the share of runs whose
  first draft passed the guards, the share that produced an email within the draft limit, and
  for each score its median and its spread (the gap between the lowest and highest quarter of
  runs, the interquartile range);
- a later suite run **holds** for a case when its share of emails produced is no lower than the
  baseline's, its share passing at the first draft is no more than one run in five below the
  baseline's, and each score's median lies inside the baseline's median plus or minus 1.5 times
  its spread;
- anything outside that is **drift**, reported with the case, the measure, the baseline and the
  new value. Drift is a report for a person, never a failure of `npm test` or of continuous
  integration;
- a baseline is replaced only by a person accepting a suite run as the new one, with the reason.

Until a first baseline is accepted, the suite reports figures and judges nothing: no absolute
number for any score is known to mean "good".

The suite also serves the checklist rows a person must judge (`docs/challenge-criteria.md`, C11,
C31, C32): every email it produces is written to a file a person can read beside the brief.

## Flow

```mermaid
flowchart TD
  S[a person runs the smoke command with cases, runs per case and a spending limit] --> V{settings complete: key, embedding model, limit?}
  V -- no --> X0[stop before any call: name what is missing, exit 2]
  V --> RV[reference vectors: the two sample emails and the two tone texts, read from the kept store]
  RV -- "missing or stale" --> RE[embed them once, through the handler, and keep them]
  RE -- "the embedding call fails" --> X1[stop before any case runs: no score could be computed; exit 1]
  RE --> L
  RV -- kept and current --> L[for each case, for each run]
  L --> B{spending so far plus one run's worst case over the limit?}
  B -- yes --> X2[stop starting runs; finished runs are kept and reported; the report says the limit stopped it; exit 1]
  B -- no --> P[the email pipeline runs on the case, under a run key of its own, through the handler]
  P -- "the model fails after the requester's retries" --> F1[the run is recorded as failed, with its attempts; the suite goes on]
  P -- "every draft rejected by the guards" --> F2[the run is recorded as producing no email, with each draft's issues; the suite goes on]
  P -- an email --> K[every other known check is run on the email]
  K --> E[the email, the case's input text and the sample are embedded, through the handler]
  E -- "the embedding call fails" --> F3[the run keeps its email and its checks, and has no scores, with the reason]
  E --> SC[scores computed and stored under the run key]
  F1 --> L
  F2 --> L
  F3 --> L
  SC --> L
  L -- every run done --> A[aggregate per case: shares, medians, spreads]
  A --> C{a baseline exists for the case?}
  C -- no --> R0[report the figures; nothing is judged]
  C -- yes --> D{every measure inside its band?}
  D -- yes --> R1[the case holds]
  D -- "a score below or above its band, or a share fell" --> R2[drift: the case, the measure, the baseline and the new value]
  R0 --> O[report and every email written to the results folder; exit 0 unless a stop above]
  R1 --> O
  R2 --> O
```

## Data model

*(All proposed, unless listed under Decided.)*

**A case**: a name; the four inputs the brief asks a person for (recipient, company, description,
tone); the helper's answer to play for it (its hints and its confidence), or that the helper
fails; which sample email it is compared with, if any; and, for the rewrite case only, a recorded
rejected first draft to start from. Cases are files under `evals/cases/`, one per case, read by
the suite and never sent to the model whole: only the four inputs and the hints reach the
pipeline, by the same path a person's answers do.

**The helper's answer in a case** is played through the helper's stand-in
(`plans/06-helper-stub.md`) with that answer, so the case is the same every run. *(Superseded
2026-12-23: "A flag lets a person use the real helper instead." The suite asks only the
stand-in; see As built, next.)*

*As built (decided 2026-12-23, below; this replaces the build in which each pass asked the
address in `HELPER_URL`):* every case file names, in `helperScenario`, one of the scenarios of
the program's own stand-in helper (`plans/06-helper-stub.md`): `high-confidence`,
`low-confidence`, `as-specified`, `always-unavailable`, or `modelled`
(`plans/14-helper-mock.md`). A case file that names none, or something that is no scenario, is
refused. Each pass starts the stand-in on the case's scenario, points the helper's client at it
and nowhere else, runs the graph, and closes it. The suite reads neither `HELPER_URL` nor
`HELPER_STUB`, so no setting changes which helper a case gets, and no path leads from the suite
to any other helper. A fixed scenario makes the case the same on every run; `modelled` makes it
vary, and its model calls are the stand-in's own and are not counted against the spending
limit *(proposed: left uncounted, since no case uses it yet)*. The report names each case's
scenario under the case, and gives per pass what the helper answered and the treatment it
earned. A case cannot yet carry hints of its own or a confidence between the two fixed ones.

A helper that fails after its retries ends the run with no email (`plans/10-agent.md`,
Decided), so a pass of a case whose scenario is `always-unavailable` is a failed pass with the
helper's failure as its reason, no writing call and no scores.

*(Superseded 2026-12-23 by the paragraph "As built" above: the field is `helperScenario`, every
case file must name one, and the stand-in is started for each pass, not once for the case.)*
*As built (2026-12-23), in part:* a case file may name a scenario of the helper's stand-in
(`src/helper-stub/helper-stub.ts`) in the field `helperStub`. For such a case the suite starts the
stand-in on this machine before the case's passes, the email graph of those passes asks it in
place of `HELPER_URL`, and it is closed after them however they end (`src/evals/suite.ts`, the
parts in `src/evals/smoke-parts.ts`). A scenario that does not exist is refused when the cases
are read, naming the case and the scenarios. `results.json` and `report.md` say, per case, that
its helper was the stand-in and which scenario. A case still cannot set its own hints: the
stand-in's scenarios set only the confidence.

**A suite run**: its own key; when it started; the cases, the runs per case, the spending limit,
the models (writing and embedding) and the commit of the code; what it spent; how it ended.

**A run** is one ordinary pipeline run (`plans/09-database.md`, `pipeline_runs`) under its own run
key, carrying the suite run's key and the case's name. Everything the record already keeps is
kept: every model call whole, every checkpoint (`plans/11-checkpointer.md`). Nothing about a run
is held only by the suite.

**A result per run**: the email, or the failure; the number of drafts; each draft's guard
verdicts and issues; the result of every other check (below); every score, each with the
embedding model that produced it and the reference it was compared with; the tokens and the time
spent.

**The aggregate per case**, over its runs: the share that produced an email; the share whose
first draft passed the guards; for each guard, how often it rejected; for each other check, the
share that passed; for each score, the median, the lowest, the highest and the interquartile
range; and the median time and spend per run.

**"n runs over x cases"**: x is the number of cases chosen, and n the number of times each is
run, so a suite run is n × x pipeline runs, each writing between one and three drafts
(`plans/12-guards.md`). Defaults: every case (eleven, below) and n = 5, so 55 runs. Both are
options of the command; n is also a setting, `SMOKE_RUNS_PER_CASE`. Five is the least that gives
a median and a spread worth reading; it is judgement, to be revisited once a first suite run
shows how much a score varies.

*As built (proposed):* the option is `--passes` and the setting `SMOKE_PASSES_PER_CASE`, since a
"run" already names a pipeline run and a suite run; and there are six cases (below), so the
default suite run is 30 passes.

**Reference vectors**: the vectors of the two sample emails and of the two tone texts, computed
once and kept, keyed by the embedding model's name and a hash of the exact text embedded. A kept
vector is stale when either changes: the embedding model setting names another model, or the
text (a sample email, or a tone text in `src/agent/prompts/`) is edited. A stale or missing
vector is computed again, through the handler, before any case runs. Where they are kept is
`plans/09-database.md`'s to decide; proposed: a table of their own, `reference_vectors`, so the
call that made each one is recorded like every other.

*As built (proposed):* the reference texts are embedded once per suite run, in one request
before any pass, and kept in memory for that run only (`src/evals/vector-book.ts`). Each pass's
texts are embedded in one request, and a text already embedded in the suite run is not sent
again. Nothing is kept between suite runs, so no vector can go stale; the cost is one small
request per suite run. Embedding calls are in the request log whole, and not stored in the
database under a run key.

**Baselines**: one file per case under `evals/baselines/`, committed, holding the aggregate of the
accepted suite run, its key, the commit and models it ran on, and the reason it was accepted.

## The cases

Decided: the brief's two examples are cases, and their emails are the samples
(`docs/challenge-brief.md`, Examples).

The samples are samples of tailoring and voice, not passing cases for the guards. Counted the way
the guards count, the first example has a sentence of 32 words and the second has sentences of
33 and 32 (`docs/challenge-criteria.md`, the note above C21), so both break the rule against a
sentence over 30 words. No test or case expects them to pass the guards, and no case checks
that an email resembles them in length or structure. The generated email for each is held to
all six rules like any other.

The sample emails are never shown to the model that writes the email, in any prompt
(`AGENTS.md`, rule 9). They are sent only to the embedding model, as text to be turned into a
vector, and the vector is used only by the suite's and the guards' arithmetic.

Proposed beyond the two, each with why it exists:

| Case | Inputs | Helper's answer | Compared with | Why |
|---|---|---|---|---|
| `brief-operator` (decided) | Jane Doe, Riverline Sportsbook, the brief's description, direct | operator, US, high volume, high KYC, confidence 0.85 *(the hints are read from the example's heading; the brief gives none)* | sample 1 | C32: the brief's first example |
| `brief-payments` (decided) | Jane Doe, ApexPay Gaming, the brief's description, warm | payments supplier, crypto-related, mixed motion, confidence 0.55 *(proposed: the middle treatment, since the example speaks "from the outside")* | sample 2 | C32: the brief's second example |
| `operator-warm` | as `brief-operator`, warm | as `brief-operator` | sample 1 | with `brief-operator`, the same input in both tones: C11 |
| `payments-direct` | as `brief-payments`, direct | as `brief-payments` | sample 2 | the other tone pair: C11 |
| `confidence-high` | Alex Gould, Big Bet Sports, the brief's CLI example description, direct | the brief's sample hints, confidence 0.85 | none | the top treatment of "How the tool handles confidence" (`README.md`) |
| `confidence-middle` | as above | the same hints, confidence 0.55 | none | the middle treatment: only the broad kind of company, as likely |
| `confidence-low` | as above | the same hints, confidence 0.15 | none | the bottom treatment: C16, 0.15 against 0.85 |
| `confidence-missing` | as above | the same hints, no confidence field | none | a missing confidence takes the bottom treatment |
| `helper-fails` | as above | 503 on every attempt | none | C15: no email is written, and the pass gives the helper's failure as its reason *(superseded: an email is still written)* |
| `not-an-operator` | an invented affiliate: a site that reviews sportsbooks and sends them players | affiliate, confidence 0.85 | none | C19: the kind of company steers the email; the brief names affiliates |
| `rewrite` | as `brief-operator` | as `brief-operator` | sample 1 | the path after a rejection: the run is resumed from a checkpoint holding a recorded first draft that breaks two rules, so the live call is the rewrite |

The three confidence cases and the missing one share every input but the confidence, so any
difference between them is the treatment's. `confidence-high` against `confidence-low` is the
pair C16 asks to be seen to differ.

*As built:* six cases, one file each under `evals/cases/`, each with the scenario the stand-in
plays for it:

| Case | Scenario | What the stand-in answers |
|---|---|---|
| `brief-operator` | `high-confidence` | the operator's hints, confidence 0.85: every hint as fact |
| `operator-warm` | `high-confidence` | the same |
| `brief-payments` | `low-confidence` | the payments supplier's hints, confidence 0.15: no hint is given |
| `payments-direct` | `low-confidence` | the same |
| `not-an-operator` (an invented affiliate, Oddsfinder Media) | `low-confidence` | a company the stand-in does not know, confidence 0.15: no hint is given |
| `thin-description` (Northgate Play, a one-line description) | `low-confidence` | the same |

The scenarios of `brief-operator` and `brief-payments` are decided; the other four are
*(proposed)*. `not-an-operator` was meant to show the kind of company steering the email (C19)
through a hint that says "affiliate"; no fixed scenario answers that for a company the stand-in
does not know, so as built the case shows only what the description alone gives. The two
samples are the brief's output emails word for word, in `evals/samples/brief-example-1.txt` and
`-2.txt`, a test holding them to the brief. The middle and missing confidence cases,
`helper-fails` and `rewrite` are not built: a case cannot carry hints or a confidence of its
own, and `rewrite` needs a recorded first draft. `SMOKE_CASES_DIRECTORY` names another folder of
case files to run in place of `evals/cases/`; the tests use it to run a case whose helper is
always unavailable.

*As built (2026-12-23):* a sixth case, `thin-description` *(wording proposed)*: Morgan Reyes,
Northgate Play, the description "An online sportsbook and casino operator.", warm, no sample,
and the helper's stand-in in its `low-confidence` scenario. The stand-in does not know the name,
so it answers its hints for an unknown company (every hint `unknown`) at confidence 0.15, the
bottom treatment. It exists to show what the writer does when the description says little and
the helper says less, and so whether the prompt's background on the industry earns its place.

## The scores

Every score is a cosine similarity, or a difference of two, computed by plain code from vectors
the embedding model returned. What is embedded of a generated email is its **body**: the text the
model wrote, without the greeting and the sign-off the program adds (`plans/10-agent.md`). The
sign-off differs by tone ("Best," or "Warm regards,"), so leaving it in would make the tone
score measure the program's own words.

The documentation's own description is the limit of what any of them means: OpenAI's guide says
embeddings "measure the relatedness of text strings" and that a similarity score does not tell
"the probability that a result is relevant"; it says nothing of tone or style. Read as: a score
says what an email is about, much more than how it sounds.

**Similarity to the sample** *(decided: decision B)*. The body against the body of the case's
sample email. Higher means the email is about the same things as the brief's example: the same
support problems, the same offer. It cannot say whether the email is as good, whether it obeys
the rules (the samples do not), or whether it sounds like the sample. Only for cases that name a
sample.

**Tone alignment** *(decided in outline: decision H; the arithmetic is proposed)*. The body
against the text of the tone asked for, minus the body against the text of the other tone. The
two tone texts are the `tone` segment's two fixed texts (`plans/10-agent.md`), the same words the
model was given, so nothing new is written to measure tone. Positive means the email is nearer the
tone it was asked for than the other one; taking the difference cancels most of what the two tone
texts share. It cannot show that the email sounds direct or warm to a person: the tone texts
describe a way of writing, and an embedding mostly answers what a text is about. It is a weak
signal until a baseline shows its spread, and a person's reading (C11) stays the check.

**Correlation between input and output** *(decided in outline: decision H; the arithmetic is
proposed)*. The body against the text of the `company_info` segment the model was given: what
the person typed and the hints as the confidence treatment passed them on. Higher means the email
is about the company it was told about. It cannot tell a hint used well from a hint repeated, and
it cannot catch an invented fact: an email that claims the company handles crypto when it was not
told so can still score high.

**Paragraph by paragraph** *(decided)*. The body is cut into its paragraphs, at each empty line,
and each paragraph is embedded on its own, beside the whole body. The brief's two samples are cut
and embedded the same way. For a case that names a sample, each paragraph is scored against the
paragraph in the same place in the sample: the introduction against the introduction, the
company's problems against the company's problems, the call to action against the call to
action. A body with the right parts in the wrong order then shows as low scores, which the
whole-body score cannot show. For every case, the tone and input scores above are also taken per
paragraph *(proposed)*, since the company's details belong in the middle paragraph. Cost: three
more embedding inputs per run in the same request, and six for the samples, made once. A body
that does not have three paragraphs gets no paragraph scores, and the structure check below
reports it.

**Suggestions for accuracy**, each *(proposed)*, with its cost:

1. **Both samples, and the difference.** For the two brief cases, the body against its own sample
   minus the body against the other sample. All Raphie emails are about support automation, so
   raw similarity to any one is high; the difference says whether this email is nearer the right
   example. Cost: one more cosine per run, no extra call (the vectors are kept).
2. **The two tones of one input against each other.** For each tone pair of cases, the median
   similarity between the direct email and the warm email of the same input. Near 1 means the
   tone changed little in what was said. Cost: arithmetic only, over vectors already made.
3. **A rubric scored by a model, beside the embeddings.** A second model reads each email and
   answers, one question at a time, whether each content requirement is met (C8, C9, C10) and
   which tone it reads as, with a reason. This is the only way here to judge what an embedding
   cannot. Cost: one more model call per email (55 per default suite run, at the writing
   model's price), a prompt that must meet `AGENTS.md`, rule 9 (it states each requirement as a
   concept and shows no sample answer), and its own variance, so its answers are aggregated like
   any score. It goes through the handler like every call.
4. **A baseline from repeated runs.** Each score read against its own median and spread for that
   case, never against a fixed number (the Goal above). Cost: one accepted suite run per case
   before anything is judged, and a new one whenever the writing or embedding model changes.
5. **Embed sentences as well as the whole body.** The highest similarity of any sentence of the
   body to the input text, beside the whole-body score, so a single sentence about the company
   in an otherwise generic email is seen. Cost: one embedding input per sentence, about 8 more
   per run, still one request.

## Known checks the suite runs

On every draft: the six guards (`plans/12-guards.md`), counted as they count, with every issue.

On every email produced, the content the brief requires (`docs/challenge-criteria.md`, C6 to C10).
None of these checks is built, and none is a guard; whether any becomes one is the owner's to
decide later. Here they are checks the suite reports:

| Row | What is checked | How |
|---|---|---|
| C6 | the recipient's name | code: the greeting holds the first name. True by construction today, since the program writes the greeting; the check proves it stays so |
| C7 | the company's name | code: the body holds the company's name, or its first word as the short form a person would use ("Riverline") *(the short-form rule is proposed)* |
| C8 | commentary on why the company's space suits automation | needs a model to judge (suggestion 3); input-output correlation is a weak stand-in |
| C9 | a clear value proposition | needs a model to judge (suggestion 3) |
| C10 | a suggestion of a call or meeting | needs a model to judge (suggestion 3); code can check only that the body ends with a question, which is a structural hint and not the requirement |

On every email produced, its structure *(decided)*: code counts the body's paragraphs, cut at each
empty line. Any number other than three fails that run of the case, and the share of runs with
three paragraphs is reported for each case. What each paragraph is about is not judged in code;
the paragraph scores above are the measure of that.

Also run on every run *(proposed)*:

- **the record is whole** (`AGENTS.md`, rule 9.6): every model call the run made, embedding calls
  included, is stored under its run key with what was sent and what came back;
- **no salutation from the model**: the body neither opens with a greeting nor closes with a
  sign-off (`plans/10-agent.md`, Tests);
- **the treatment took**: for the confidence cases, the `company_info` segment the model was given
  holds every hint, only the broad two, or none, as the treatment says. This is a check on the
  prompt, in code, not on the email.

C11, C31 and C32 are a person's to judge. The suite's part is to write each email, by case and
run, into the results folder, with the brief's sample beside it.

## OpenAI's evaluation product

Decision E said OpenAI's evaluation product is used if OpenAI offers one. It no longer does:

- The installed `openai` package, version 7.82.1, still has the client for it,
  `client.evals` with `create`, `retrieve`, `update`, `list`, `delete` and `runs`, and its
  graders: string check, text similarity (with `cosine` among its metrics), a model that scores,
  a model that labels, a Python script, and a combination of these. It could grade stored outputs
  given as a file of lines. But the package marks it: "The Evals API shut down on November 30,
  2026" and "@deprecated ... Use Promptfoo instead" (`node_modules/openai/resources/evals/evals.d.ts`).
- OpenAI's deprecations page lists, shut down on 2026-11-30, the "Evals API and dashboard,
  Datasets, prompt optimizer, and graders for eval workflows", replaced by "Promptfoo"; and the
  stand-alone grader endpoints "/alpha/graders/run and /alpha/graders/validate" now "return HTTP
  410" (`https://developers.openai.com/api/docs/deprecations`;
  `node_modules/openai/resources/fine-tuning/alpha/graders.d.ts`).
- OpenAI's migration page describes Promptfoo as "an open-source CLI and library for evaluating
  and red-teaming AI apps and agents" (`https://developers.openai.com/cookbook/examples/evaluation/moving-from-openai-evals-to-promptfoo`).
  Promptfoo's own documentation lists, among its checks, `similar` ("Embeddings and cosine
  similarity are above a threshold"), `llm-rubric`, `javascript`, `cost` and `latency`, and a way
  to grade outputs already made, with `--model-outputs` (`https://www.promptfoo.dev/docs/configuration/expected-outputs/`).

So the condition of decision E is not met, and nothing of OpenAI's evaluation product is used.
Promptfoo, its named successor, is not used either (OPEN-46): the suite is the project's own
code, so that every call it makes goes through the request handler.

## The guard-side alignment score

Decided (G, H, I): the guards gain a quick embedding check on the way out, for alignment of tone
and of content. Its score is returned with the finished email. It does not reject anything. It is
a stub, and `README.md` says so. The simplest thing that meets them *(proposed)*, written in
full in `plans/12-guards.md`:

- it runs once per run, on the draft that passed the guards, not on rejected drafts;
- one embedding request, through the handler, with four inputs: the body, the two tone texts,
  and the `company_info` text the model was given *(proposed, as built; the plan before had two
  inputs, with the tone texts' vectors kept as reference vectors. The stub has no store to keep
  them in, and embedding them each run adds about a hundred input tokens)*;
- two numbers come back with the email: **tone alignment** and **correlation between input and
  output**, as defined above, each with the embedding model's name;
- they are stored under the run key with the email, and the embedding call is stored whole like
  every call;
- when the embedding call fails, the email is still returned and stored, with no scores and the
  reason;
- it adds one request per run: about 350 input tokens at the price the documentation lists for
  the recommended model, $0.02 per million tokens, so under a thousandth of a cent; and one round
  trip of time, not measured, after the email is shown, so the person does not wait for it.

The smoke suite computes the same two scores the same way, by the same code, and adds its own.

## Edge contracts

**The embedding model** is `text-embedding-3-small` (decision J; OPEN-45). The same
model serves both uses, the suite's scores and the guards' alignment score, so a score from one
can be read beside a score from the other. It is set by `OPENAI_EMBEDDING_MODEL`, with that
model as its default, like the provider's other settings. It is written into the OpenAI
provider's module as a model definition, beside the model that writes, and an embedding
request goes through the handler like every model call
(`plans/07-agentic-request-handler.md`, Invariant). The candidates considered, from OpenAI's
documentation and the installed package
(`node_modules/openai/resources/embeddings.d.ts` lists exactly `text-embedding-ada-002`,
`text-embedding-3-small`, `text-embedding-3-large`):

| Model | Vector, by default | Price per million tokens | The documentation says |
|---|---|---|---|
| `text-embedding-3-small` | 1536 numbers | $0.02 | "our improved, more performant version of our ada embedding model" |
| `text-embedding-3-large` | 3072 numbers | $0.13 | "our most capable embedding model for both english and non-english tasks" |
| `text-embedding-ada-002` | not stated on the page read | not stated on the page read | the older model the small one improves on |

Recommended: `text-embedding-3-small`. The emails are short and in English, so the large model's
stated strength in other languages buys nothing; it is six and a half times cheaper; and the
`text-embedding-3` models accept a smaller vector size (the `dimensions` option), which ada does
not. Whether the project's key reaches it is not verified: no call may be made to check, and
`plans/07-agentic-request-handler.md` records that the key reaches 95 models without listing
them. The first live call is the check.

**Through the handler** *(proposed; `plans/07-agentic-request-handler.md` must change when this
is built)*. An embedding request is a model call, so the invariant holds it: the provider module
is the only place that calls OpenAI's embeddings endpoint, under the requester's limits and
retries, in the request log whole, in the tally and before the alerter. What changes:

- the handler gains `embed(texts)`, returning one vector per text with the provider, the model,
  the duration and the attempts, or raising a failure that carries every attempt;
- the provider interface gains its embedding models, and the two halves of a call it already has
  for text: the operation that makes one embeddings request for a list of texts, and the reading
  of the vectors out of the answer;
- the chooser is given only embedding candidates for an embedding request, so it can never pick
  a text model for it, nor the reverse;
- the tally counts embedding calls under their model like any other; the slow alert uses the
  provider's existing limit, `OPENAI_SLOW_ALERT_MS`;
- the answer is not streamed: the request's status events are emitted, and no token events;
- the request log holds the inputs and the vectors whole (about 1536 numbers per text), as
  `AGENTS.md`, rule 9.6 requires. Whole, and not only their count and length *(proposed)*: a
  count says the call happened but cannot rebuild what it returned, and a score cannot be checked
  later without the vectors it was computed from. The cost is size: about 30 kilobytes of log per
  text, one line per attempt, under a megabyte for a default suite run of 55 runs;
- the provider asks for the vectors as numbers by name (`encoding_format: "float"`) *(proposed)*.
  Left unasked, the `openai` package asks the service for base64 and decodes it itself
  (`node_modules/openai/lib/embeddings.js`), so the body on the wire would not be the body
  recorded, and the record would hold an encoded string, not the vectors;
- an answer that does not hold one vector per text is a failure that carries the attempts and
  says how many it held, as an answer with no text is for a completion *(proposed)*.

Built so far (Rollout stage 1, without its live call): everything in the list above, the setting
`OPENAI_EMBEDDING_MODEL` read through `src/config/config.ts`, and the provider's embedding models
held as a list of their own beside the models that write. Not built: the provider is handed the
embedding model by whoever makes it, and the one command that makes a provider today
(`src/cli/test-model.ts`) does not yet read the setting or pass it, so it uses the default; and
an embedding call is not yet handed to a caller to store in the database, as a completion is
(`plans/09-database.md` holds no table for it yet).

**Where a score lives** *(proposed; `plans/09-database.md` must change when this is built)*: a
table `email_scores`, one row per score: the run key, the draft number, the score's name, its
value, the embedding model, what it was compared with (a reference vector's key, or the run's
own input), and when. An evaluation reads a run's scores back by its run key, beside the run's
calls and checkpoints. The graph's state carries the scores too, so the final checkpoint holds
them (`plans/11-checkpointer.md`).

*Not built:* the suite's scores are in its results folder only, not in the database.

**The command** *(proposed)*:

```
npm run smoke -- [--cases <name,...>] [--runs <n>] [--limit-usd <amount>] [--real-helper] [--accept-baseline "<reason>"]
```

- `--cases`: by name, every case when absent; `--runs`: n, `SMOKE_RUNS_PER_CASE` when absent, 5
  when that is unset;
- `--real-helper` *(superseded 2026-12-23: not built, and not to be; the suite asks only the
  program's own stand-in)*;
- `--accept-baseline` writes this suite run's aggregate as the baseline of each case it ran, with
  the reason; nothing else writes a baseline;
- exit code 0 when the suite ran, whatever it found; 1 when a stop in the Flow ended it; 2 for a
  command or setting written wrong.

*As built:* `npm run smoke -- [--cases <name,...>] [--passes <n>] [--limit-usd <dollars>]`, from
`src/evals/smoke.ts`, with the exit codes above; a database that cannot start also ends it with 1.
`--real-helper` is not built and will not be (decided 2026-12-23, below), and
`--accept-baseline` is not built (Rollout stage 5). `npm run smoke:compare -- <first folder> <second folder>`
(`src/evals/compare-results.ts`) prints, per case, the shares and each score's median and spread
in the two suite runs side by side.

**Never part of `npm test` or of continuous integration.** The suite lives under `evals/`, which
the test runner does not collect (it collects `tests/**/*.test.ts`, `vitest.config.ts`), and no
script that `npm run check`, the push hook or `.github/workflows/checks.yml` runs starts it. This
is how both invariants of `plans/07-agentic-request-handler.md` stand: every call the suite makes
goes through the handler, and the suite is not a test. It is the by-hand replay against live
models that plan 07 already foresees, run a chosen number of times. The suite's own code is
tested by `npm test`, offline, against recordings (Tests, below).

*As built (proposed):* the suite's code is under `src/evals/`, beside the arithmetic, so the
linter, the type check and coverage reach it; only its data (`evals/cases/`, `evals/samples/`)
and its results are under `evals/`. It stays out of `npm test` because nothing the tests or
`npm run check` run starts it, which `tests/evals/collection.test.ts` holds.

**A spending limit per suite run** *(proposed)*. `--limit-usd`, or `SMOKE_LIMIT_USD`, with no
default: the suite does not start without one. Spending is counted from the token counts each
answer reports, at the prices per million tokens set for each model in `SMOKE_PRICES` *(the
writing model's price is not verified here and must be set from OpenAI's pricing page)*. Before
each run, the suite adds that run's worst case (three drafts and one embedding request at the
largest answer seen so far) to what has been spent, and starts no run that would cross the limit.

**Where results are written** *(proposed)*: the record in the database, as above; and for a
person, `evals/results/<suite run key>/`, which git ignores: `report.md` (the aggregate, each
case held or drifting, and every stop), and one file per run with the email, its checks and its
scores, beside the case's sample.

*As built (proposed):* the folder is named by the suite run's start time, and holds two files:
`report.md`, every email by case and pass with the sample beside it, its checks and scores, then
each case's figures, then the totals; and `results.json`, the same for a program, which
`npm run smoke:compare` reads. Holding or drifting is not judged (no baseline yet).

**Where the arithmetic lives** *(proposed)*: in `src/evals/` (`cosine.ts`, `aggregate.ts`), not
under `evals/`, because the guards' alignment score uses the same code and the suite's runner is
not part of the program. It holds no model and makes no call. The quartiles behind the median and
the interquartile range are by linear interpolation between the two nearest ranks *(proposed)*,
the default of most statistics tools, so a person can check a figure in a spreadsheet. A vector
of zero length, an empty one included, is refused as having no direction; figures of no values,
and an aggregate of no runs, are refused rather than given as zero.

## Tests

Written first, under `tests/evals/`, offline: no live model, played back from recorded answers
(`plans/07-agentic-request-handler.md`), against a real Postgres where a store is involved.

- `tests/similarity/cosine.test.ts`: two equal vectors give 1; two at right angles give 0; opposite
  give minus 1; vectors of different lengths are refused, not compared; a zero vector is refused.
- `tests/evals/scores.test.ts`: tone alignment is the similarity to the chosen tone minus the
  similarity to the other, and is positive for a body nearer the chosen one; the body embedded
  excludes the greeting and the sign-off; correlation is computed against the `company_info` text
  the model was given, not against what the person typed alone.
- `tests/evals/aggregate.test.ts`: the median, the lowest, the highest and the interquartile range
  of a known list; the share passing at the first draft counts a run whose second draft passed as
  not passing; a run with no scores counts in the shares and not in a score's figures.
- `tests/evals/baseline.test.ts`: a median exactly on the band's edge holds; just outside drifts;
  a share that fell by more than one run in five drifts; with no baseline nothing is judged.
- `tests/evals/limit.test.ts`: with spend plus the worst case over the limit, no further run
  starts and the finished runs are kept; with no limit set, the suite refuses before any call;
  spend is counted from the recorded token counts and the set prices.
- `tests/evals/reference-vectors.test.ts`: a kept vector is used when its model and text hash
  match; changing either makes it stale and it is computed again; the recorded embedding call is
  stored under its run key.
- `tests/evals/collection.test.ts`: nothing under `evals/` is collected by `npm test`.
- `tests/evals/failure-paths.test.ts`: a recorded embedding failure leaves the run's email and
  checks, with no scores and the reason; a recorded model failure leaves a failed run and the
  suite goes on to the next.
- `tests/evals/checks.test.ts`: C6 and C7's code checks, each at its boundary (the short form of
  the company's name passes, another company's name does not).

## Rollout

1. The embedding call through the handler (plan 07's change), its tests against a local server.
   Then one real embedding call, made by a person, and its record read (`AGENTS.md`, rule 9.7).
2. The guard-side alignment score, as the stub of `plans/12-guards.md`; `README.md` already says it
   is a stub.
3. The cases, the reference vectors, the scores and the aggregate, each from its failing test.
4. The command with its spending limit. A first suite run of one case, one run, read whole, then
   the full default.
5. A first baseline accepted by a person. Until then, figures only.
6. Suggestions 1 to 5, as the owner rules on them.

## Open in this plan

- OPEN-54 *(gap, not an owner call)*: the spending limit does not count the email graph's own
  alignment embeddings request, one per pass.

The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: OPEN-51: the smoke suite asks only the program's own stand-in helper; each case
  plays a named answer through it. Runs kept before this ruling were all written with no hints
  and are not comparable with later runs. This replaces each pass asking the helper at the
  address in the settings.
- 2026-12-23: One case of the smoke suite has a thin description and runs with the helper's
  stand-in at low confidence, and a case may name a scenario of the stand-in. For the cases that
  name a scenario, this replaces the earlier decision to leave cases that set the helper's
  answer out for now. *(superseded the same day: every case now names a scenario, and the suite asks only the stand-in)*
- 2026-12-23: Smoke suite runs are kept in the repository, in a `performance` folder, each
  pinned to its commit, its date and its figures, so that the emails' scores can be tracked
  over time.
- 2026-12-23: *(superseded in part, for cases that name a stand-in scenario, by the entry
  above)* Cases that set the helper's answer (the confidence cases, a helper that fails,
  a rewrite) are left out for now, and `README.md` says so under "With more time".
- 2026-12-23: Nothing limits the cost of a suite run's first pass, and that is left as it is
  for now: the overspend is at most one pass. `README.md` says so under "With more time".
- 2026-12-23: Each generated email is cut into its paragraphs and each paragraph is embedded on
  its own, and the samples the same way, so the scores are taken paragraph by paragraph as well
  as for the whole body.
- 2026-12-23: The suite checks the three-paragraph structure the agent is told to write
  (`plans/10-agent.md`): an introduction with tailored background, the problems Raphie can solve
  for this company, and the call to action.
- 2026-12-23: OPEN-46: the suite stays the project's own code, with every call through the
  request handler. Promptfoo is not used.
- 2026-12-23: OPEN-45: the embedding model is `text-embedding-3-small`.
- 2026-12-23: The embedding model is added to the OpenAI provider's module as a model
  definition, and embedding requests go through the model handler, as every model call does.
- 2026-12-23: The tool needs an embedding model. The same model serves the smoke suite's scores
  and the guards' alignment score.
- 2026-12-23: The embedding check in the guards is a stub, and `README.md` says so.
- 2026-12-23: One way to check alignment, open to better: alignment with the tone asked for, and
  correlation between what went into the prompt and what came out. It is kept simple.
- 2026-12-23: The guards gain a quick embedding check of each finished email for alignment of
  tone and of content. Its score is returned with the email. It does not gate: no email is
  rejected on it for now.
- 2026-12-23: The aim is a full evaluation suite.
- 2026-12-23: If OpenAI offers an evaluation product or model for this, it is used as well.
  *(Its condition is not met: OpenAI's evaluation product shut down on 2026-11-30; see above and
  OPEN-46.)*
- 2026-12-23: The smoke suite runs the guards and every other known check the project has.
- 2026-12-23: Suggestions that make the suite more accurate are welcome, each with its cost.
- 2026-12-23: The brief's two example emails are the samples. A similarity score is produced from
  embeddings of a generated email and the sample.
- 2026-12-23: There is a smoke suite: tests that run live model calls a set number of times over a
  set of cases and pin the results against known behaviour, with evaluations built on
  embeddings.

## Change log

- 2026-12-24: Checked on the owner's instruction to mark the plates that are built; this one keeps its draft mark, because it is built in part. Not built: six of the eleven cases exist under `evals/cases/` (the three confidence cases, `confidence-missing`, `helper-fails` and `rewrite` do not), and no baseline is kept: there is no `--accept-baseline` and no comparison against one (rollout step 5). The command, the spending limit, the scores, the aggregate and `smoke:compare` are built.
- 2026-12-24: Wording brought into line with the tool as built, in the commit that adds this entry, with no change in behaviour: the
  `--real-helper` flag and the sentence promising it are marked superseded (the suite asks only
  the stand-in), and so is the earlier as-built paragraph about a `helperStub` field. That
  field's declaration, which nothing wrote or read, is removed from
  `src/evals/suite-report.ts`.
- 2026-12-24: Moves with no change in behaviour, in the commit that adds this entry.
  `cosineSimilarity` and its two errors moved from `src/evals/cosine.ts` to
  `src/similarity/cosine.ts`, with the test (`tests/similarity/cosine.test.ts`), so the guards
  no longer import this module. The suite takes `startHelperStandIn` and the scenario names
  from `src/helper-stand-in/` and no longer imports `src/cli/`.
- 2026-12-23: In the commit that adds this entry, the email graph's alignment score stores its
  embeddings request under the run (OPEN-50). The suite's record check and its spending read
  only the rows of the steps `hints` and `write`, so neither changes; the graph's own embeddings
  request is still not counted in the spending, logged as OPEN-54.
- 2026-12-23: Three runs kept in `performance/` (`64a1e0c`), the first with the helper answering:
  five passes each on `brief-operator`, `brief-payments` and `thin-description`, one run for each
  of three versions of the prompt's background section (`performance/index.md`).
- 2026-12-23: The commits of the entries below that name only their own commit: the suite on the
  stand-in is `33600bd`; a failed pass for a helper that fails is `04c386e`; a case that names a
  scenario, and the thin description, are `c07c934`; the removal of the six runs is `5997662`.
- 2026-12-23: The suite moved onto the stand-in helper, in the commit that adds this entry.
  `src/evals/cases.ts` reads each case's `helperScenario` and refuses a file without a known
  one; `src/evals/pass.ts` starts the stand-in for each pass through `helperPlaying` and closes
  it; `src/evals/smoke-parts.ts` builds that from `startHelperStandIn`
  (`src/cli/helper-stand-in.ts`); the report (`src/evals/suite-report.ts`,
  `src/evals/markdown-report.ts`) names each case's scenario and no longer holds a helper
  address. The five case files gained their scenario, and `evals/cases/thin-description.json`
  was added. `SMOKE_CASES_DIRECTORY` added to `src/config/config.ts`. Tests in
  `tests/evals/cases.test.ts` and `tests/evals/smoke-command.test.ts`, seen to fail with the
  client pointed back at the address in the settings. Nothing under `performance/` was changed
  and no run was kept for this change.
- 2026-12-23: A pass whose helper fails is now a failed pass, in the commit that adds this
  entry, because the email graph no longer writes an email without the helper's answer
  (`plans/10-agent.md`). `src/evals/pass.ts` takes the helper's answer of a produced email from
  the run's result and no longer puts a stand-in "failed" answer where none was recorded;
  `src/evals/suite.ts` reads the two tone texts directly. A test in
  `tests/evals/smoke-command.test.ts` holds the failed pass. The consequence for runs against
  the real endpoint is logged as OPEN-51. No suite run was made for this change.
- 2026-12-23: Built, in the commit that adds this entry, from the failing tests in
  `tests/evals/cases.test.ts` and `tests/evals/smoke-command.test.ts`: a case may name a scenario
  of the helper's stand-in, whose passes then ask the stand-in, started for the case and closed
  after it; an unknown scenario is refused when the cases are read; the report names the
  scenario per case. The case `evals/cases/thin-description.json` added. Written into The
  helper's answer in a case and The cases, as built; `README.md` and
  `docs/architecture/evals.md` updated. *(superseded the same day: every case now names a scenario, and the suite asks only the stand-in)*
- 2026-12-23: The six runs kept in `performance/` removed, in the commit that adds this
  entry. Every pass of each had found the real helper endpoint unavailable, so the figures
  measured only emails written without hints. The `smoke-it` skill now refuses to keep a run
  in which the helper did not answer as the case intends.
- 2026-12-23: Check C6 looks for the name the greeting is written with, in the commit that
  adds this entry (`src/evals/checks.ts`, `tests/evals/checks.test.ts`). It looked for the
  first typed word, so it would have failed "Dr. Sarah Chen", whom the program greets
  "Hi Sarah,". It now asks `firstNameOf` in `src/agent/salutation.ts`, the function the greeting
  itself uses (`plans/10-agent.md`).
- 2026-12-23: `performance/` added, in the commit that adds this entry, with the first three
  runs: the prompt before the three-paragraph form, with it, and with the closing paragraph
  refined. Kept by hand; the suite does not write the entry itself.
- 2026-12-23: The two items left out for now written into `README.md`, "With more time", and
  two stale lines of `README.md` corrected, in the commit that adds this entry.
- 2026-12-23: Built, in commits e94dc5c, 12f73b8 and 1454a49, with the documentation in the
  commit that adds this entry: Rollout stages 3 and 4 without their live runs. The settings
  (`SMOKE_LIMIT_USD`, `SMOKE_PRICES`, `SMOKE_PASSES_PER_CASE`, `SMOKE_RESULTS_DIRECTORY`, in
  `src/config/config.ts`); the paragraph cut, the known checks (C6, C7, three paragraphs, C10's
  closing question, no salutation from the model, the record whole) and the scores, whole body and
  per paragraph, against the sample's paragraph in the same place; the spending limit; five cases
  and the two samples; the command `npm run smoke`, its report and `results.json`, and
  `npm run smoke:compare`. Tested end to end through the command against stand-ins on this
  machine (`tests/evals/smoke-command.test.ts`). No live run has been made. Written into the
  helper's answer, the cases, the reference vectors, the command, where results are written and
  where the code lives, each as built. Not built: played helper answers and the cases that need
  them, `rewrite`, baselines and drift, `--accept-baseline`, scores in the database, the rubric.

- 2026-12-23: Built, in commit 22d7435: Rollout stage 2 in part, the guard-side alignment score
  as a function (`src/guards/alignment.ts`) using `src/evals/cosine.ts`, tested through the real
  handler against a local server (`tests/guards/alignment.test.ts`). The tone texts are embedded
  in the same request as the body each run, not kept; written into The guard-side alignment score
  as proposed. Not built: its call from the graph, storing the scores, the per-paragraph scores.
- 2026-12-23: The structure check and the paragraph scores written into The scores and Known
  checks. Not built.
- 2026-12-23: Built, in the commit that adds this entry: the arithmetic of Rollout stage 3, from
  the failing tests `tests/evals/cosine.test.ts` and `tests/evals/aggregate.test.ts`, in
  `src/evals/cosine.ts` and `src/evals/aggregate.ts`. The aggregate gives the number of runs, the
  two shares and each score's median, lowest, highest and interquartile range. Not built: the
  aggregate's per-guard, per-check, time and spend measures, `scores.test.ts`, the cases, the
  reference vectors, the baseline and everything after. Where the code lives and the quartile
  method written into the edge contracts as proposed.

- 2026-12-23: Built, in the commit that adds this entry: Rollout stage 1 without its live call.
  The embedding request through the handler (`src/model/handler.ts`, `src/model/embeddings.ts`,
  `src/model/provider.ts`, `src/model/providers/openai.ts`), the setting
  (`src/config/config.ts`), and their tests against a local server
  (`tests/model/handler-embeddings.test.ts`, `tests/model/openai-embeddings.test.ts`). Written
  into the edge contracts: why vectors are logged whole, the float encoding, the failure for
  missing vectors, and what is not built. No real embedding call has been made.

- 2026-12-23: OPEN-45 and OPEN-46 resolved and written into the edge contracts.
- 2026-12-23: Plate written. Nothing of it is built. It depends on changes to
  `plans/07-agentic-request-handler.md` (the embedding call) and `plans/09-database.md` (where
  scores and reference vectors are kept), which are listed here and not made. OPEN-45 and
  OPEN-46 logged.
