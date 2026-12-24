# 10 — Agent

[← Index](00-index.md) · [07 Agentic request handler](07-agentic-request-handler.md) · [11 Checkpointer](11-checkpointer.md) · [12 Guards](12-guards.md) · [02 Command line](02-command-line.md) · [17 Moving further onto LangGraph](17-moving-further-onto-langgraph.md) · [Open questions](90-open-questions.md)

## Goal

The module that runs the model pipeline: the steps the tool takes from its input to its
output, as a graph. It is built on LangGraph, with LangChain for the pieces a graph's steps
are made of.

The graph is procedural: its steps and their order are fixed in code, and the model chooses
none of them. The model does one thing, which is to write a draft of the email. Everything
round that (fetching the hints, building the prompt, checking the draft, sending a rejected
draft back) is a step the graph takes by rule.

Three things live here beside the graph:

- **the prompt**, built from named segments, so each part of what the model is told has one
  home and the whole can be read in order;
- **the handling of a rejected draft**: when the guards (`plans/12-guards.md`) report
  failures, the graph asks the model again, and what the model is shown of the earlier draft
  comes from the checkpoint (`plans/11-checkpointer.md`);
- **a tool module**, as a stub: the place tools would be defined and described to the model.
  The pipeline uses none today.

The first thing built is still the hello graph: one step that asks the model to say hello,
run by the command line's `test-model`, so the path from command to graph to model exists
before the email graph is built on it.

## Flow

```mermaid
flowchart TD
  S[a run starts with the recipient, the company, the description, the tone, and the run's key] --> H[step hints: ask the helper about the company, through the requester]
  H -- answered --> B[the hints and their confidence go into the state]
  H -- "fails after the requester's retries" --> X0[the run ends failed; the failure says why and carries each attempt; the model is never asked and no email is written]
  B --> P[step prompt: build the prompt from its segments, from the state alone]
  P --> W[step write: the model streams a draft, through the handler]
  W -- "fails after the requester's retries, or the stream breaks off" --> X1[the run ends failed; the failure carries each attempt]
  W --> G["step guards: every condition is run on the draft; one more, proposed, checks the body alone for a greeting or sign-off of its own"]
  G -- "a condition raises" --> X2[the run ends failed and names the condition]
  G -- pass --> R[the program adds the greeting and the sign-off; the email is rendered]
  R --> AS["step alignment (proposed): the score of plans/12-guards.md, or no score and why; it rejects nothing"]
  AS --> ST["step store: the email is written as one row of the emails table (plans/09-database.md); the run ends succeeded"]
  ST -- "the row cannot be stored" --> X5[the run ends failed with the database's error]
  G -- reject --> C[the draft and its issues are in the state, and the state is checkpointed]
  C -- cannot be saved --> X3[the run stops and says so]
  C --> L{fewer than three drafts so far?}
  L -- no --> X4[the run ends failed; the last draft and its issues are reported as a failure, and no email is output]
  L -- yes --> P
```

A run that stopped part-way is resumed under its key from its last checkpoint. If that was
after a rejection, the next prompt is built from the saved drafts and issues exactly as it
would have been, and no draft already paid for is asked for again.

## Data model

**The graph's state**: what is carried from step to step, and what the checkpointer saves.

- the inputs: the recipient's name, the company's name, the description, the tone;
- the hints: the helper's answer and its confidence, with the treatment the confidence earned
  (a run whose helper failed ends at the hints step, so its state holds none);
- the drafts, in order: each with its number, its text, and the guards' verdicts and issues;
- the result: the email that passed, or the failure;
- the alignment score of the email that passed, or that there is none and why *(proposed)*, so a
  finished run run again under its key returns it without asking for it again.

The state holds no secret. The model's key lives in the provider.

**The run's key**: one per run of the graph, the idempotency key that the checkpointer and
the database file everything under.

**The prompt's segments.** The prompt is modular: eight named segments, each built by its own
piece of code from the state, and one more that the tool module supplies. The names are
decided; what each holds is proposed.

| Segment | What it holds *(proposed)* | Changes |
|---|---|---|
| `identity` | Who is writing and on whose behalf: Raphie, what it does, and who it writes to. | never |
| `voice` | How a Raphie email reads whatever its tone: like one person writing to another. | never |
| `email_form` | The form every email has, whoever it goes to: the greeting and sign-off are the program's, and the body is three paragraphs, each with one job: an introduction with background tailored to the recipient's kind of company, then the problems Raphie can solve for this company, then the call to action. | never |
| `tone` | How this email should sound: one of two fixed texts, for direct and for warm. | with the person's choice; two values |
| `alert` | What the guards reported on the latest rejected draft, passed back to the model: every issue, each with the rule broken and where. Absent on a first draft. *(Whether the segment keeps this name is OPEN-36.)* | every rewrite |
| `instruction` | The task: to write the body in the form `email_form` sets out, how much to rest on what is known of the company and how much on the background, and what to do when a draft has been passed back. It also holds the rules a draft must never break, the brief's six, as the guards count them. | never |
| `company_info` | What the person typed (the recipient's name, the company's name, the description), then what the helper's hints add, with how far they can be trusted; or that nothing else is known. | every run |
| `background` | What is known about Raphie and the support work it does, from research into the company; then working knowledge of the sports betting industry and its vocabulary, from research with its sources in `docs/betting-knowledge-sources.md`: what players dispute with operators, when betting peaks, how regulation shapes support work, what suppliers do, and the trade's own words with their American and British forms, including the terms the brief's examples use. The same on every request. | never |
| `turn_history` | The earlier drafts of this run, each whole, oldest first, and for every draft but the latest the issues found in it. Empty for a first draft. | every draft |
| `tools` | From the tool module: which tools are available and their definitions. Empty today. | when a tool is added |

No segment is written from memory of an earlier step. Each is built from the state, so a
prompt built after a resume is the same prompt.

**A rejected draft comes back through `turn_history` and `alert`.** When the guards reject
a draft, the graph does not patch the prompt. It saves the draft and its issues in the state,
and the next prompt is built by the same segment code as the first. `turn_history` then holds
the rejected draft, and `alert` holds what the guards found in it. The `instruction` segment,
which never changes, already says what those two mean: fix every issue and write the body
again. Together they are the addendum of `plans/12-guards.md`: the streamed response, the
issues, and the request to fix and stream again.

**The greeting and the sign-off are added by the program, not written by the model.** The
model is told to write no salutation and writes the body only. The program puts the greeting
before it and the sign-off after it, exactly as the brief's two examples have them:

- the greeting is "Hi", the recipient's first name and a comma, on a line of its own;
- the sign-off is "Best," for the direct tone and "Warm regards," for the warm tone, then
  "Raphie" on the next line;
- there is no subject line.

*(Proposed: the first name is the first word of the name the person typed, so "Alex Gould"
gives "Alex"; every title typed before the name is passed over, with its full stop or without,
so "Dr. Sarah Chen" and "Dr Sarah Chen" give "Sarah" and "Prof. Dr. Hans Müller" gives "Hans";
titles with one word after them are greeted whole, so "Ms. Lee" gives "Ms. Lee"; a couple is
greeted as typed, so "Mr. and Mrs. Smith" gives "Mr. and Mrs. Smith"; the guards check the
whole email, greeting and sign-off included, so the rule against two consecutive sentences
starting alike holds across the two joins, and the model is told the words the greeting and the
sign-off begin with.)* The recipient's name is in
every email by construction (`docs/challenge-criteria.md`, row C6).

**How the helper's confidence is handled.** The program turns the helper's confidence into
one of three stated treatments before the prompt is built, so the model is told how to treat
the hints and is not left to weigh a number. The treatments are drawn from the brief: it
names 0.85 and 0.15 as answers that must not be treated alike, and its two example emails
show two ways of speaking about a company. The first states specifics as known ("the
operational complexity that comes with US requirements"). The second speaks from outside
("From the outside, ApexPay Gaming looks like the kind of business where…") and turns a
specific hint into a general remark.

| The helper's answer | What `company_info` gives the model | How the email speaks |
|---|---|---|
| high confidence | every hint, as fact | states what bears on the company's support work plainly, as the brief's first example does |
| middling confidence | only the industry and the kind of company, as likely | as someone looking from outside, as the brief's second example does; nothing specific beyond the description |
| low confidence, or a confidence that is missing or outside 0 to 1 | nothing beyond the description | from the description, with what it leaves out filled from `background`: what Raphie sees across businesses of that kind, never as a claim about this one |

*(Proposed: the two lines are 0.7 and 0.4, each an environment variable with that default.
They are judgement: the brief gives only the two anchors.)* The reasoning is written in `README.md`, under "How the tool handles confidence", and is
to be written at the head of the code that draws the lines (`docs/challenge-criteria.md`, rows C16 and C17).

**Where the background comes from.** Read on 2026-12-23:

- Raphie's own site, `https://raphie.com/`: what it is, its three ways of working, the
  systems it connects to, the areas of support it covers, how sensitive cases are escalated
  and logged, and its team's history in the industry.
- One trade-press article, on `sccgmanagement.com`, an automated summary of a piece in iGaming
  Business: the kinds of request named (withdrawal status, bet settlement, bonus terms) and
  what is escalated to a person.
- Three other trade-press pages refused to be fetched and were not read.
- For the industry part, regulators' complaint data and rules, operators' house rules and help
  pages, trade press and vendor glossaries, each read and listed with what it supports in
  `docs/betting-knowledge-sources.md`. The prompt states nothing about the industry that is not
  marked there as supported or partly supported.

The site's published figures and its named customers are left out of the prompt
(OPEN-34). Raphie's public material speaks to operators; it says nothing of suppliers,
affiliates or payments companies, which the brief also names, so for those the background
has only what the brief says.

## Caching

Decided: the prompt is optimized for caching, the decisions are documented in the agent
module, and caching is a switch at the provider's level in the handler
(`plans/07-agentic-request-handler.md`).

A provider can reuse its work on the opening of a prompt it has seen before, and charges less
for that part. Only an opening that is byte-for-byte the same as an earlier one is reused. So
every decision below is about keeping the opening the same for as long as possible. They are
*(proposed)* until signed off, and each is to be written, with its reason, in two places when
built: the comment at the head of the code that orders the segments (`src/agent/prompt/`), and
`docs/architecture/agent.md`.

1. **The segments are sent in the order of how often they change, not the order they are
   named in.** Sent order: `identity`, `voice`, `email_form`, `background`, `instruction`,
   `tools`, then `tone`, `company_info`, `turn_history`, `alert`. The first six never change between
   runs; the rest change more often the later they come.
2. **The first six are the request's instructions and the last four are its input.** That is
   the split `plans/07-agentic-request-handler.md` already makes, so the handler needs nothing
   new to keep the fixed part first.
3. **`tone` is the first thing that varies.** It has two values, so there are two openings in
   use across all runs, one for each tone, and every run of the same tone shares its opening
   up to the company's details.
4. **`turn_history` only ever grows, and `alert` comes last.** A rewrite is the request most
   likely to meet a warm cache: it follows the first draft's request within seconds and is
   identical to it up to the history. `alert` is replaced on every rewrite, so it is the
   last thing sent and nothing after it is lost. A third draft's request matches the
   second's as far as the end of the first draft's text.
5. **Nothing that varies is written into a fixed segment**: no name, no date, no run key, no
   hint. A fixed segment is a constant text.
6. **Segments are joined the same way every time**: the same headings, the same separators,
   the same order, and an empty segment (`tools` today) is left out the same way on every
   request.
7. **Requests of one kind carry one cache key**: the email graph's writing step names its
   kind, and the provider derives the key (`plans/07-agentic-request-handler.md`).
8. **Whether it works is measured, not assumed**: the count of input tokens served from the
   cache is read from each response and kept with the attempt. A provider caches only above
   a minimum prompt length, so a short prompt is not cached however it is arranged; the
   figures show whether this one is.

## Edge contracts

**Packages** *(proposed)*: `@langchain/langgraph` for the graph, `@langchain/core` for
messages and the chat model interface. Both are imported only inside `src/agent/`.

**The agent** (`src/agent/`): `runHello(prompt, onEvent)` builds and runs the hello graph and
returns the text with the provider, model and attempts. As built it is
`runHello({ runKey, request }, { handler, recorder, onEvent })`: the command makes the run's key
and the parts, and the agent records the run and stores each model call under the step that
made it (`plans/09-database.md`). The email graph is a new graph beside
it *(proposed: `writeEmail(inputs, onEvent)`, returning the email or raising the failure)*. As
built it is `writeEmail({ runKey, inputs }, parts)` in `src/agent/email-graph.ts`, shaped like
`runHello`: `parts` are the handler, the helper's client, the recorder, the checkpointer, the
settings (`maxDrafts`, the confidence lines), the guards (the brief's six by default) and a
listener. It answers with the email, greeting and sign-off included, the run's key, how many
drafts it took, what the helper gave, the provider and the model. It raises one named error for
each way of failing: `HelperUnavailableError` (the helper, after the requester's retries, with
every attempt), `ModelFailedError` (the model, after the requester's retries, with every
attempt), `EveryDraftRejectedError` (with the last draft and its issues) and
`ConditionCouldNotRunError` (a condition's code raised). *(Proposed: a body that arrived with a
greeting or a sign-off in it is no longer a failure, `SalutationInBodyError`, but a rejected
draft; see The salutation, below.)* A checkpoint that cannot be saved fails the run with
the saver's own error; it is not a named error yet (OPEN-26 of `plans/11-checkpointer.md`).
*(Proposed: the answer also carries the alignment score of `plans/12-guards.md`, and `parts`
gain an `embedder` that makes its one embeddings request; the program passes the handler.)*

**The steps** *(proposed)*: `hints`, `prompt`, `write`, `guards`, in the order of the flow.
Each is one function from the state to an addition to the state. As built there is a fifth,
`rejected`, that only raises the failure once every draft allowed was rejected, so the last
draft and its issues are checkpointed before the run fails, and a run of the same key again
raises the same failure and calls nothing *(proposed)*. Every step waits for its checkpoint to be
saved before the next starts; LangGraph's default saves it while the next step runs, and a test
found the rejected draft not yet saved when the rewrite was requested.

**The hints step** calls the helper through the requester (`plans/01-requester.md`), with the
company's name as the brief gives it. A helper that fails after the requester's retries fails
the run (decided 2026-12-23, below): the step raises the client's `HelperUnavailableError`, with
why and every attempt, the run is recorded as failed, the model is never asked, and no email is
written. The attempts at the helper are stored under the step `hints` before the failure is
raised. Nothing of the step is checkpointed, so the run resumed with `resume <key>`
(`plans/11-checkpointer.md`) asks the helper again.
A helper that answers with a low confidence is a different case: it answered, and the email is
written from the description (How the helper's confidence is handled, above).

As built, the client is `src/helper/helper-client.ts`: one `POST` of `{ "name": <company> }` to
`HELPER_URL`, through the requester, each attempt reported to the alerter as `helper` and
judged slow past `HELPER_SLOW_ALERT_MS`, 5000 by default *(proposed: no plan set the helper's slow
limit)*, and the finished call stored under the step `hints`. An answer that is not an object
cannot be read: it ends the run with no email, asked once and not retried, and is reported as
an answer that could not be read (decided 2026-12-23, below), and
a field of the wrong type is left out *(proposed)*. The step
chooses the confidence's treatment when the helper answers and keeps it with the answer in the
state, so a resumed run builds the same prompt even if the lines changed meanwhile; the prompt
reads the treatment from the state, not the lines (this replaces the confidence lines passed
beside the state, below). The step tells the listener two events of its own *(names
proposed)*: hints requested, then hints received (the treatment and the confidence), for the
command's waiting and hints lines (`plans/02-command-line.md`). When the helper fails there is
no second event: the raised failure says why.

**The model call inside a step** goes through the agentic request handler, as every model
call does (the invariant of `plans/07-agentic-request-handler.md`). A graph step is given a
chat model of our own, written to LangChain's chat model interface, that hands each call to
the handler. LangGraph sees an ordinary chat model; underneath, the requester's limits, the
log, the tally, the alerts and the event stream apply. LangChain's own OpenAI chat model is
not used. A LangChain feature that needs more of the interface (tool calling, structured
output) is passed through this class when a step first needs it.

**The prompt** (`src/agent/prompt/`) *(layout proposed)*: one file per segment, each
exporting a function from the state to that segment's text, and one file that orders them and
returns the instructions and the input. The fixed segments' texts are files of their own
under `src/agent/prompts/`, so a prompt can be read and reviewed without reading code.

As built: `buildEmailPrompt(state)` in `src/agent/prompt/email-prompt.ts`, and every segment,
take the state alone; `company_info` reads the treatment the hints step kept with the helper's
answer. (Until the email graph was built, `buildEmailPrompt` and `companyInfoSegment` took the two
confidence lines beside the state.) The layouts are filled with the `mustache`
package, on single braces, behind `src/agent/prompt/layout.ts` *(package proposed)*. Two layouts
gained section markers and no sent wording: each hint's line in `company-info.layout.md` sits in
a block of its own, so a hint that is missing drops with its label, and `turn-history.layout.md`
has a findings block, so its heading is sent once per draft and its line once per issue. A hint
returned as unknown is left out as one not returned, and a treatment left with no hint to give
is sent as nothing else known *(proposed)*. The state's drafts carry their issues, not the
guards' verdicts; a draft in the state is one the guards rejected. `npm run build` copies every
non-TypeScript file under `src/` into `dist/`, so the compiled copy reads its texts beside
itself.

**The salutation** (`src/agent/salutation.ts`), as built: `withSalutation(body, inputs)` gives
the greeting line, a blank line, the body trimmed of the space around it, a blank line, and the
two lines of the sign-off, as the brief's examples are laid out. A body whose first line, or
whose last or second-to-last line, ends with a comma, or whose last line is "Raphie", is refused
with `SalutationInBodyError` *(proposed: recognised by the shape of a salutation line, not by
its words)*. Whether the email graph turns that refusal into an issue the model is asked to fix
is for the graph's build. As first built, it did not: the write step raised the refusal and the
run failed. *(Proposed, as now built: the guards reject it themselves. A seventh condition,
`no salutation in the body` (`src/guards/conditions/no-salutation-in-body.ts`), reads the draft as
the model wrote it, before the greeting and the sign-off are joined to it, and reports each
greeting or sign-off line as an issue in the same shape as every other condition's: the rule "The
body carries no greeting and no sign-off, because the program adds both", the line, and which of
the two it is. The graph runs it with the brief's six, so it is in the same verdicts, the same
reject event and the same rewrite loop, within the same limit of drafts. The brief's six are
unchanged and remain the brief's list. `withSalutation` still refuses such a body, as the last
line of defence for a caller that skips the guards.)*

**The guards** (`plans/12-guards.md`) are a step: they take the write step's stream and
report. As built, the write step keeps the request's text events and its last event in the state,
and the guards step hands the guards a replay of them, with the greeting and the sign-off as the
frame, so the draft is checkpointed before it is checked and a resumed run checks it without
asking the model again. One consequence: the guards' streaming event comes once the draft has
been written, not at its first token. A rejected draft's issues are kept as the rule in the
brief's words and, as where, the sentence that broke it in quotation marks followed by what is
wrong *(proposed)*. What follows a rejection is decided here: the state is checkpointed, and while fewer
than three drafts have been written the graph returns to the prompt step. The number is an
environment variable *(name proposed: `GUARDS_MAX_DRAFTS`)*, 3 by default. After the last
draft is rejected the run fails and no email is output.

**The tool module** (`src/agent/tools/`), a stub:

- a tool is a name, a description for the model, a definition of its arguments, and the code
  that runs it;
- the module holds the list of tools, and builds the `tools` segment from it: which tools are
  available and each one's definition;
- the list is empty, so the segment is empty and is left out of the prompt; its layout is
  `src/agent/prompts/tools.layout.md`, whose one sentence of its own is a placeholder until a
  first tool is added *(proposed)*;
- the definitions are our own and not tied to one provider's wire format; running a tool the
  model asks for is not built. When it is, a tool's result answers its call (`AGENTS.md`,
  rule 9).

The pipeline has no tool because nothing in it is the model's to decide: the helper is called
once on every run with an input the program already has, and the guards are code.

**The command line**: `test-model` calls the agent in place of calling the handler. What it
prints does not change: the request's events, the text as it arrives, then the provider, the
model, the attempts and the tally. The command that asks a person for the four inputs and
runs the email graph belongs to `plans/02-command-line.md`.

## Tests

Written first, against a local server speaking the provider's wire format
(`tests/support/openai-stream.ts`). No test calls a live model
(`plans/07-agentic-request-handler.md`).

- `tests/agent/hello.test.ts`: the graph returns the model's text; the model is asked
  exactly once; a 503 then a 200 still returns the text; when the model fails, the run fails
  and carries the attempts; events and tokens reach the listener in order; the prompt reaches
  the model as input, with fixed instructions ahead of it; the call is in the request log,
  the tally and before the alerter, which shows it went through the handler.
- `tests/cli/test-model.test.ts`: every existing case still holds with the command re-hooked,
  and one more shows the call went through the graph (the run has a key, and it is printed).
- `tests/agent/prompt/segments.test.ts`:
  - each segment is built from the state alone: the same state gives the same text;
  - a fixed segment's text is the same for two different companies, tones and histories;
  - `tone` differs between direct and warm and is one of exactly two texts;
  - `company_info` holds the three things the person typed, each once;
  - `background` is the same text whatever the company, the hints or the confidence;
  - `background` holds a part on the industry under its own heading, after the part on Raphie,
    the same on every run;
  - `company_info` gives every hint, only the two broad ones, or none (saying nothing else is
    known) for a confidence above the upper line, between the lines, and below the lower line;
    exactly at a line counts as above it;
  - a confidence that is missing, below 0 or above 1 is treated as the lowest;
  - `turn_history` is empty for a first draft, and after a rejection holds that draft whole;
    after two, it holds both drafts and the first one's issues;
  - `alert` is absent for a first draft, and after a rejection holds every issue of the
    latest draft and none of an earlier one;
  - `tools` is empty while the list of tools is empty.
- `tests/agent/prompt/order.test.ts` (the caching decisions, one test each):
  - the instructions sent for two different runs are byte-identical;
  - the input begins with `tone`, and two runs of the same tone share everything before
    `company_info`;
  - the second draft's request is byte-identical to the first's up to where `turn_history`
    begins, and the third's is identical to the second's up to where the second's history
    ends;
  - no input value (a name, the description, a hint, the run's key) appears in the
    instructions.
- `tests/agent/salutation.test.ts`:
  - the greeting is "Hi", the first name and a comma, for a name of one word and of several;
  - the sign-off is "Best," then "Raphie" for direct, and "Warm regards," then "Raphie" for
    warm;
  - the email is the greeting, the body and the sign-off, with nothing of the body changed;
  - a body that itself opens with a greeting or closes with a sign-off is rejected, not
    doubled.
- `tests/agent/tools.test.ts`: with no tools the segment is empty; a tool added to the list
  appears in the segment with its name, description and arguments.
- `tests/agent/email-graph.test.ts`:
  - a run with hints asks the helper once and the model once, and returns the email;
  - a helper that answers 503 on every attempt ends the run with the helper's failure, carrying
    every attempt; the model is never asked; the run is recorded as failed with why; every
    attempt at the helper is stored; and the run resumed under its key (`resumeEmail`) asks the
    helper again and, when it answers, writes the email;
  - a first draft that breaks a rule and a second that does not: the model is asked twice,
    and only the passing draft is returned;
  - when every draft breaks a rule, the model is asked exactly three times, the run fails,
    and no email is returned;
  - with the limit set to 2 by its variable, the model is asked exactly twice;
  - the second draft is checked by every condition, not only those the first failed;
  - a model that fails after the requester's retries fails the run, with the attempts.
- As built, the email graph's tests are `tests/agent/email-graph.test.ts` (the cases above, and
  the four failures, the guards' frame, the hints events and the record) and
  `tests/agent/email-checkpoints.test.ts` (the two below, a finished run and a run whose every
  draft was rejected run again, the order of the checkpoints, a resume after the confidence lines
  moved, and no model key in a checkpoint), driven by `tests/support/email-graph.ts`.
- `tests/agent/checkpointer.test.ts` *(with `plans/11-checkpointer.md`)*:
  - a rejected draft and its issues are in the run's checkpoints before the second model
    request is made;
  - a run stopped after a rejection and resumed asks the model once more, not twice, and the
    request it sends is byte-identical to the one the uninterrupted run would have sent.

## Rollout

1. The packages, the hello graph and its tests.
2. `test-model` re-hooked. Check: `npm run cli -- test-model` prints a hello from the real
   model, and the log holds the call.
3. The prompt's segments and their order, with the caching decisions written at the head of
   the ordering code and in `docs/architecture/agent.md`.
4. The tool module's stub.
5. The email graph: hints, prompt, write. After the fixed segments' texts are agreed.
6. The guards step and the return of a rejected draft. After `plans/12-guards.md` is built.
7. The checkpointer attached (`plans/11-checkpointer.md`), and the resume tests.
8. One real email is drawn through the whole graph and its record read: every prompt sent,
   whole, and the cached-token figures (`AGENTS.md`, rule 9).

## Open in this plan

- OPEN-36: whether the `alert` segment keeps its name.

The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: The email a run produces is stored as one row of the `emails` table by a step of
  the graph after the passing draft, `store`, so its checkpoint covers the row: a finished run
  resumed adds none, a resume that writes another email adds another, and a failure to store
  fails the run before it is marked succeeded (`plans/09-database.md`).
- 2026-12-23: The industry knowledge in the background section stays, in its condensed form.
  The choice between no industry knowledge, the knowledge in full and the condensed text was
  left to the agent on the measured results. Fifteen live passes on each, with the stand-in as
  the helper, did not separate the three on any figure or on a reading of the emails
  (`performance/index.md`, the runs for `9fd5708`, `ec410b7` and `5018af3`). The condensed text
  was kept because it holds what no case yet exercises, the American and British words for a
  company's own market, at about 540 fewer input tokens a request than the full text. Without
  the knowledge a request is about 960 tokens smaller still, and scored the same.
- 2026-12-23: OPEN-52: a helper answer that cannot be read as an object of hints ends the run
  with no email, as built. The command's first line for it says the helper's answer could not
  be read.
- 2026-12-23: When the helper is unavailable after the requester's retries, no email is
  written; the command reports the failure and exits non-zero. This replaces the decision that
  the email is written without hints. A helper that answers with a low confidence still gets an
  email, written from the description.
- 2026-12-23: The background segment also holds working knowledge of the sports betting industry
  and its vocabulary: what players dispute with operators, when betting peaks, how regulation
  shapes support work, what suppliers do, and the trade's own words with their American and
  British forms. It comes from research, with its sources in `docs/betting-knowledge-sources.md`,
  and not from a model's memory. It is general knowledge of the industry and is never stated as
  known about the recipient's company.
- 2026-12-23: The run's row keeps the `graph` column for now; nothing is changed. Which graph made
  a run is a fact about the run, said once, and the viewer stays out of LangGraph's own tables
  (OPEN-48).
- 2026-12-23: The system leans on LangGraph only lightly today; as it grows, the intent is to
  move fully onto LangGraph's own facilities. That move is not being acted on now and is left
  open (OPEN-49, `plans/17-moving-further-onto-langgraph.md`).
- 2026-12-23: The model a run first used is saved in the graph's state as the run starts, and
  every call the run makes, and every resume, asks the request handler for that model, whatever
  it would choose now (`plans/11-checkpointer.md`, OPEN-28).
- 2026-12-23: The hello graph and the email graph are resumed by the same function, a thin
  layer over LangGraph's checkpointer (`plans/11-checkpointer.md`).
- 2026-12-23: The closing paragraph asks whether the offer as a whole is worth the reader's
  time, and repeats none of the email's details; it does not say where Raphie would be put
  to work. Each tone says how its closing differs: the direct tone makes the request small
  and definite by giving how long the call takes, with the purpose left bare; the warm tone
  presents the call as informal and puts its purpose as the result the reader's team would
  feel. The rule against naming a day or time for the call stays, in both tones, because the
  tool cannot know the sender's calendar. This replaces the closing wording marked
  *(proposed)* in the change log entry for `02a6bfb`.
- 2026-12-23: The body has a clear structure of three paragraphs, as the brief's two examples
  have: an introduction with background tailored to the recipient's kind of company; then the
  problems Raphie can solve for this company; then the call to action. The smoke suite checks
  it (`plans/15-smoke-and-evals.md`).
- 2026-12-23: The structure is a segment of its own, `email_form`, placed high in the prompt,
  because it is the same for every email. This adds a ninth segment to the eight first named.
- 2026-12-23: The model writes no salutation. The greeting and the sign-off are added by the
  program, exactly as the brief's examples have them, with no subject line.
- 2026-12-23: OPEN-32: the `alert` segment holds the issues the guards pass back.
- 2026-12-23: OPEN-35: the email follows the brief's wording of what Raphie offers, deflecting
  repetitive tickets included.
- 2026-12-23: OPEN-34: an email quotes none of Raphie's published figures and names none of
  its customers.
- 2026-12-23: The `background` segment holds what is known about Raphie, from research into
  the company. It is used to fill the gaps where the helper's confidence is low.
- 2026-12-23: OPEN-33: how confidence is handled is drawn from the variation in the brief's
  own examples. This gives three treatments: hints as fact, the broad kind of company as
  likely, and the description alone with the background filling the gaps.
- 2026-12-23: The graph is procedural: its steps are fixed in code.
- 2026-12-23: The agent has a tool module, as a stub: tool calls are abstracted, and a segment
  of the prompt tells the model which tools are available and what their definitions are. The
  pipeline uses no tool for now.
- 2026-12-23: The graph handles a draft the guards rejected by way of the checkpoint. This is
  procedural, and is done by building the prompt from segments.
- 2026-12-23: The prompt is fully modular, in the segments `identity`, `voice`, `tone`,
  `alert`, `instruction`, `company_info`, `background` and `turn_history`.
- 2026-12-23: The prompts are optimized for caching, and the caching decisions are documented
  in the agent module. Caching is a switch at the provider's level in the handler.
- 2026-12-23: At most three drafts of an email are written, and the number is set by an
  environment variable (`plans/12-guards.md`, OPEN-30).
- 2026-12-23: What follows a guard's rejection is handled by the agentic system, step by
  step; the guards only report (`plans/12-guards.md`).
- 2026-12-23: OPEN-11: a step's model call goes through the agentic request handler, by way of
  a chat model of our own written to LangChain's interface. All model calls go through the
  handler.
- 2026-12-23: The agent module is built on LangGraph and LangChain.
- 2026-12-23: For now the agent is a stub that makes one hello-world model call, and the
  command line's `test-model` is re-hooked to it.

## Change log

- 2026-12-24: Built, in the commit that adds this entry: a sixth step, `store`, after
  `alignment` and before the end (`src/agent/email-steps.ts`, `src/agent/email-graph.ts`),
  which writes the email that passed to the `emails` table through the recorder. A run's
  checkpoints therefore end with one more, listed by `list-checkpoints` as `store`. A run
  resumed from a checkpoint before it, such as the one holding the written draft, runs it again
  and adds a row. Held by `tests/agent/email-row.test.ts`, `tests/agent/email-checkpoints.test.ts`
  and `tests/cli/resume.test.ts`.
- 2026-12-24: Wording brought into line with the tool as built (`10e9c33`), with no change in behaviour: the note on where the two confidence lines sit no longer says what the outside endpoint answered; that is in `docs/helper-endpoint-outage.md`.
- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/agent/` holds the hello graph, the prompt's segments, the tool module's stub, and the email graph with its hints, prompt, write, guards and alignment steps, checkpointed; `tests/agent/` and the end-to-end cases pass. Rollout step 8, a person reading one real run's record, is not something the code shows. OPEN-36, the `alert` segment's name, stays open. Items marked proposed in this plate were built as written and stand as built.
- 2026-12-23: The commits of the entries below that name only their own commit: the joining of the
  release line is `b86d87c`; the industry knowledge is `33f5f21`, its condensing `9a4e4cc`, and
  the ruling that the condensed text stays (Decided) `357f6ed`; the end of a run whose helper
  fails is `04c386e`; the error for an answer that cannot be read is `33600bd`.
- 2026-12-23: The release line (`release/2026-12-23-f104812`) joined this one, in the merge
  commit that adds this entry. The email graph keeps both: the hints step lets
  `HelperUnavailableError` end the run, and the write step asks the handler kept to the model
  the run first used; `writeEmail` only starts new runs and `resumeEmail` continues one through
  `resumeRun`. The test that ran the same key again after the helper failed now resumes it with
  `resumeEmail` (`tests/agent/email-graph.test.ts`), since a key already used is refused. This
  line's OPEN-48 and OPEN-49 are renumbered OPEN-51 and OPEN-52, the release having used both
  numbers for other questions.
- 2026-12-23: The industry knowledge in `src/agent/prompts/background.md` condensed, in the
  commit that adds this entry *(wording proposed)*, from 1,605 words to 1,130. The list of
  terms no longer defines words a model already holds; it keeps only where they are easy to
  get wrong: the American and British pairs, the terms with a narrower place than they seem
  to have, and Raphie's own two. The account of how support works keeps what bears on support
  work and drops the named British race meetings, the detail of state and British complaint
  deadlines, the approval some states require to void bets, and affiliates.
- 2026-12-23: An answer that cannot be read has an error and a line of its own, in the commit
  that adds this entry: `HelperAnswerUnreadableError` in `src/helper/helper-client.ts`, a kind
  of `HelperUnavailableError`, and in `src/cli/email-outcome.ts` the line `No email: the
  helper's answer could not be read, and no email is written without it.` The helper the graph
  asks is, by default, the program's own stand-in (`plans/06-helper-stub.md`). Tests in
  `tests/helper/helper-client.test.ts` and `tests/cli/write-email.test.ts`.
- 2026-12-23: A helper that fails after its retries now ends the run, in the commit that adds
  this entry. The hints step (`src/agent/email-steps.ts`) no longer catches the helper client's
  `HelperUnavailableError`; `writeEmail` raises it after the run is recorded as failed, and no
  writing or embeddings request is made. The state's helper answer (`src/agent/email-state.ts`)
  lost its "failed, and why" form and is now always the hints with their treatment; the event
  `hints unavailable` is removed from `src/events/events.ts`. The flow, the data model, the
  table of treatments, the hints step's contract and the tests above were changed to match.
  `src/agent/prompts/` needed no change: no prompt text spoke of a helper that failed, and the
  text sent for a low confidence is the same as before. Tests in
  `tests/agent/email-graph.test.ts`, each seen to fail with the old step restored.
- 2026-12-23: `src/agent/prompts/background.md` gained the industry knowledge and vocabulary,
  in three parts under the part about Raphie: how support works in the industry, the words the
  industry uses, and how to use the section. Its last paragraph was replaced by the third. The
  research behind it, with its sources and statuses, is `docs/betting-knowledge-sources.md`. A
  test in `tests/agent/prompt/segments.test.ts` holds the industry part under its own heading;
  the three email recordings of the end-to-end tests were made again
  (`plans/16-end-to-end-tests.md`). In the commit that adds this entry.
- 2026-12-23: The proposed rule for the first name now describes the cases built: a run of titles
  (`00f301a`), a couple (`358acee`) and a title without its full stop (`98708a8`). They rest on
  the one function that tells a title (`e19975a`), and the smoke suite's check C6 follows the
  same rule since `3dae961`. The rule stays proposed. No code changes.
- 2026-12-23: `main` at `f104812` joined this line, in the merge commit that adds this entry,
  bringing the greeting that passes over a title. Nothing of the email graph or the hello graph
  changed in the joining.
- 2026-12-23: The greeting's handling of titles extended, in five commits; the rule for the
  first name stays proposed: it has not been ruled on.
  - `e19975a`: `src/guards/sentences.ts` exports one function that tells a title,
    `isKnownPrefix`, and both the sentence splitter and `src/agent/salutation.ts` ask it; the
    set of titles was built twice before.
  - `00f301a`: a whole run of titles is passed over. "Prof. Dr. Hans Müller" was greeted
    "Hi Dr.," and is now "Hi Hans,"; "Prof. Dr. Müller" is "Hi Prof. Dr. Müller,".
  - `358acee`: when the word after the titles is "and" or "&" the whole typed name is greeted.
    "Mr. and Mrs. Smith" was greeted "Hi and," and is now "Hi Mr. and Mrs. Smith,".
  - `98708a8`: a title typed without its full stop is known. "Dr Sarah Chen" was greeted
    "Hi Dr," and is now "Hi Sarah,"; "Ms Lee" is "Hi Ms Lee,". Only the eight listed titles
    are known, as whole words, so "Sir Ian McKellen" is still greeted "Hi Sir," and "Major Tom"
    "Hi Major,". Where a sentence ends is unchanged: the splitter asks only about a word that
    ends in punctuation.
  - The commit that adds this entry: the smoke suite's check C6 (`src/evals/checks.ts`) looks
    for the name `firstNameOf` in `src/agent/salutation.ts` gives, the same function the
    greeting is written with, so it no longer fails a recipient typed with a title.
  Tests: `tests/agent/salutation.test.ts`, `tests/guards/sentences.test.ts`,
  `tests/evals/checks.test.ts`. Nothing sent to the model changed.
- 2026-12-23: The greeting no longer takes a title for the first name, in the commit that adds
  this entry (`src/agent/salutation.ts`, `tests/agent/salutation.test.ts`). Before it,
  "Dr. Sarah Chen" was greeted "Hi Dr.," and "Ms. Lee" "Hi Ms.,". Now a title typed first is
  passed over when two or more words follow it ("Hi Sarah,") and kept with the word after it
  when only one does ("Hi Ms. Lee,"). The titles are the guards' list, `KNOWN_PREFIXES` in
  `src/guards/sentences.ts`, in any capitals and written with their full stop; a title typed
  without one ("Dr Sarah Chen") is still taken for the first name. The rule for the first name
  stays proposed: it has not been ruled on. The smoke suite's check C6
  (`src/evals/checks.ts`) still looks for the first typed word in the greeting, so it would
  fail a case whose recipient has a title and two more words; no case has one today.
- 2026-12-23: The email line joined again at `bfb6041`, in 8d772bb, bringing the reworded closing
  paragraph and the helper mock's company analysis; `write-email` still has no resume option.
  This line's OPEN-42 and OPEN-43 are renumbered OPEN-48 and OPEN-49.
- 2026-12-23: The rulings on where a run records its graph and on moving further onto LangGraph
  recorded, with the stub plate `plans/17-moving-further-onto-langgraph.md`, in the commit that
  adds this entry. Nothing built.
- 2026-12-23: In 71f167f, `inputsSavedUnder` is removed from `src/agent/email-graph.ts`: no
  command reads a run's inputs to resume it, as `resume` continues the run from its checkpoint.
- 2026-12-23: The line that built the alignment step and the salutation condition
  (`build/email`, 62f4625) joined this one, in the merge commit that adds this entry: the email
  graph keeps the model the run first used and only starts new runs, as built here, and gains
  the `alignment` step and `EMAIL_CONDITIONS`; the email a run saved is read from the passed
  draft, where that line moved it.
- 2026-12-23: Built, in 4b71b8e: both graphs keep `model`, the provider and model the run
  first used, in their state (`src/agent/hello.ts`, `src/agent/email-graph.ts`), and their
  model steps ask the handler kept to it (`src/agent/email-steps.ts`). `writeEmail` and
  `runHello` only start new runs; a run is continued by `resumeEmail` and `resumeHello`, which
  call `resumeRun` (`src/agent/resume.ts`). The email graph gains readers that run no step:
  `emailHistory`, `emailOf` and `emailStoppedAt`, used by `src/agent/saved-runs.ts`. Each graph
  names itself in the run's row (`hello`, `email`).
- 2026-12-23: The closing paragraph reworded after a prompt review, in the commit that adds
  this entry: `src/agent/prompts/email-form.md`, `src/agent/prompts/tone-direct.md` and
  `src/agent/prompts/tone-warm.md`. The review found that the voice section's two calls for
  specifics, and the closing's own "points back to what the email has already said", led the
  model to restate the middle paragraph in the closing, and that neither tone said how its
  closing differs. Three wordings were measured, five live passes a case; the one adopted
  kept the day-or-time rule. Its kept run is in `performance/`.
- 2026-12-23: The closing paragraph refined after a review of the whole prompt, in the commit
  that adds this entry *(wording proposed)*. `src/agent/prompts/email-form.md` now says the
  closing is one sentence, a question asking whether the reader would be open to a short call,
  which points back to what the email has said and names neither Raphie nor the company again;
  `src/agent/prompts/tone-warm.md` now asks for the call "in a question that carries no
  pressure", in place of "so it is as easy to decline as to accept", which the model had been
  answering with a statement and a line letting the reader off. Cause, measured: the brief's
  own two closings score 0.578 against each other, and a closing that named Raphie and the
  company scored 0.476 against the first sample's where one that named neither scored 0.825.
  Five live passes on each of the brief's two examples before and after: the median
  similarity of the closing to the sample's went from 0.483 to 0.549 and from 0.532 to 0.632,
  and the warm example's passes that ended on a question from 1 of 5 to 5 of 5
  (`performance/`).
- 2026-12-23: The salutation check moved from the graph into the guards, as the owner ruled that
  the guards should reject such a draft where they can: the condition
  `src/guards/conditions/no-salutation-in-body.ts`, run with the brief's six; the guards now hand
  every condition the draft as the model wrote it beside the whole email
  (`src/guards/condition.ts`). The write step tells the listener when a draft is requested, with
  its number (`draft requested`, `src/events/events.ts`), for the command's "writing" line
  *(proposed)*. In the commit that adds this entry; tests in
  `tests/guards/conditions/no-salutation-in-body.test.ts`, `tests/guards/guards.test.ts` and
  `tests/agent/email-graph.test.ts`.
- 2026-12-23: Built on branch `build/write-email` (5b6bf2c), all
  *(proposed)*: a body that arrives with its own greeting or sign-off becomes a rejected draft
  (The salutation, in the edge contracts), in place of failing the run with
  `SalutationInBodyError`; a fifth step, `alignment`, after the guards pass, gives the email its
  alignment score (`plans/12-guards.md`), kept in the state and so checkpointed, and returned with
  the email; `src/agent/prompt/tone.ts` gains `toneText(tone)`, the text of a named tone. Tests in
  `tests/agent/email-graph.test.ts`, `tests/agent/email-checkpoints.test.ts` and
  `tests/agent/prompt/segments.test.ts`. At first the graph's guards step looked for the
  salutation itself; that was moved into the guards (the entry above).
- 2026-12-23: Rollout steps 5, 6 and 7 built on branch `build/email`: the email graph, its
  guards step and the return of a rejected draft, with the checkpointer attached and the resume
  tests. The settings `GUARDS_MAX_DRAFTS` and `HELPER_SLOW_ALERT_MS` (f5a5db3); the confidence
  treatment kept with the helper's answer in the state (c7ed7f0); the greeting and sign-off as
  the guards' frame (2af0b80); the helper's client, `src/helper/helper-client.ts` (0a359c6);
  the graph, `src/agent/email-graph.ts` and `src/agent/email-steps.ts`, with its errors in
  `src/agent/email-errors.ts` and the kept stream in `src/agent/draft-stream.ts` (2ae906b). The
  checkpointed run, shared with the hello graph, now takes the state a new run starts from and
  waits for each checkpoint to be saved. Departures, written into the edge contracts above:
  `writeEmail`'s shape; the fifth step, `rejected`; the treatment kept in the state in place of
  the lines passed beside it; the helper's slow limit; the three hints events; the salutation
  refusal raised as a failure; the guards reading a replay of the stream; the shape of a kept
  issue. Not built: no row is written to the `emails` table (its `subject` column must hold a
  value, and the email has no subject line); the guards' and hints events are not written to the
  request log. No live model or real helper was called; rollout step 8 is not done.

- 2026-12-23: The `email_form` segment built, in the commit that adds this entry:
  `src/agent/prompts/email-form.md` and `src/agent/prompt/email-form.ts`, sent third, after
  `identity` and `voice`. It takes from `src/agent/prompts/instruction.md` the statement that
  the program adds the greeting and sign-off, the list of what the body must contain and "two
  or three paragraphs", and states the three paragraphs and the job of each. No guard checks
  the number of paragraphs: the guards are the brief's six rules. One real call was made for
  each of the brief's two examples with the whole prompt; both bodies came back as three
  paragraphs in that order and, with the greeting and sign-off added, passed the six
  conditions.
- 2026-12-23: The checkpointer attached (rollout step 3; `plans/11-checkpointer.md`), in the
  commit that adds this entry. The hello graph also runs the guards it is given, as steps after
  the model's, the hook point for `plans/12-guards.md`; with none given it is the one step.
- 2026-12-23: Rollout stages 3 and 4 built, with the salutation, on branch `build/agent-prompt`:
  the email graph's state (`src/agent/email-state.ts`); one file per segment and the ordering
  file under `src/agent/prompt/`, with the caching decisions at the head of
  `src/agent/prompt/email-prompt.ts` and in `docs/architecture/agent.md`; the confidence
  treatment in `src/agent/confidence.ts`, its lines the settings `HELPER_CONFIDENCE_HIGH` and
  `HELPER_CONFIDENCE_LOW` (94da675); the tool module's stub in `src/agent/tools/tools.ts`
  (87569f0); the order (46ff79c); the salutation in `src/agent/salutation.ts` (7ca239d); the
  build copying the prompt texts into `dist/` (70533c8). The linter no longer formats
  `src/agent/prompts/` (768beca), since those texts are sent as written. Departures, written
  into the edge contracts above: the confidence lines are passed beside the state; the layouts'
  section markers; unknown hints left out; the drafts carry issues, not verdicts; the tools
  layout's placeholder sentence; the salutation's blank lines and its refusal by shape. Nothing
  calls these yet; no model was asked.
- 2026-12-23: The commits of the entries below: the hello graph and the chat model of our own are
  `64799de`; the email graph's plan, the prompt drafts and the confidence strategy in `README.md`
  arrived in `7df169a`. `742cfa6` added a second graph to `src/agent/`, the helper mock's company
  analysis (`plans/14-helper-mock.md`). Of the tests this plate lists, `tests/agent/hello.test.ts`
  and `tests/cli/test-model.test.ts` exist and pass; the others wait for the email graph, of which no
  code is built. The ruling that the model be given sports betting's working knowledge, in the
  decision log since `42bdcf6`, is not yet carried into this plate.
- 2026-12-23: The strategy for confidence written into `README.md`, and the push chain and
  the prompt-review skill told to keep it up to date. One real call was made with the
  drafted prompt through `test-model`, for the brief's first example with the direct tone; the
  body it returned passed the six rules once the greeting and sign-off were added.
- 2026-12-23: Brought onto the build line that holds the hello graph as built. This plate's
  questions are renumbered so they do not collide with other branches: OPEN-21 to OPEN-27
  became OPEN-30 to OPEN-36, in that order.
- 2026-12-23: `alert` changed from the standing rules to the guards' issues on the latest
  draft, and moved to the end of the prompt; the six rules moved into `instruction`. The
  greeting and the sign-off taken out of the model's hands. The prompt drafts changed to
  match: `src/agent/prompts/alert.md` removed and its rules joined to `instruction.md`,
  `alert.layout.md` added, the two tone texts and `turn-history.layout.md` reworded. OPEN-32,
  OPEN-34 and OPEN-35 resolved; OPEN-36 logged.
- 2026-12-23: `background` changed from the helper's hints to a fixed text about Raphie, and
  moved into the fixed part of the prompt; the hints moved into `company_info`. The handling
  of confidence written into the data model with its sources. The prompt drafts under
  `src/agent/prompts/` changed to match: `background.md` added, the hints' layout merged into
  `company-info.layout.md`, and `instruction.md` reworded. OPEN-34 and OPEN-35 logged.
- 2026-12-23: The email graph, the prompt's segments, the caching decisions, the handling of
  a rejected draft and the tool module's stub written into the plate. OPEN-32 and OPEN-33
  logged. A first draft of the fixed segments' texts is being written under
  `src/agent/prompts/` for review; no code is built.
- 2026-12-23: Built, in the commit that adds this entry, on the proposed packages, pinned:
  `@langchain/langgraph` 1.8.2, `@langchain/core` 1.5.7, and `zod` 4.6.7, which LangGraph
  requires beside it. `src/agent/handler-chat-model.ts` is the chat model of our own;
  `src/agent/hello.ts` the stub graph; `test-model` re-hooked. Departures: `runHello` takes the
  run's key and the recorder (above); the chat model refuses, before sending, a conversation
  the handler's request cannot carry, since it takes only instructions and one input. The
  invariant's lint rule is in `plans/07-agentic-request-handler.md`. Rollout step 2's check
  against the real model was not run: no live model call is made by an agent; it was driven
  against a local stand-in.
- 2026-12-23: OPEN-11 resolved in the edge contracts.
- 2026-12-23: Plate written.
