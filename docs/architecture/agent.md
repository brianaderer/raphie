# Agent

[← Architecture index](README.md) · Plan: [plans/10-agent.md](../../plans/10-agent.md)

## Purpose

Runs the model pipeline as LangGraph graphs. The email graph turns the four inputs a person types
into a finished cold outreach email: it asks the helper for hints, builds the prompt, has the
model write a draft and the guards check it, and sends a rejected draft back for a rewrite, up to
a limit. No command runs it yet; the command and the smoke suite are to call `writeEmail`.

The hello graph is the first stub, one step that asks the model to say hello; `test-model` runs
it.

Beside them are the parts the email graph is built from: its state, the prompt built from that
state in named segments, the treatment of the helper's confidence, the tool module's stub, and
the greeting and sign-off the program puts round the model's body.

## Public interface

| Name | File | What it does |
|---|---|---|
| `writeEmail(run, parts)` | `src/agent/email-graph.ts` | Runs the email graph under `run.runKey` on `run.inputs` (the recipient's name, the company's name, its description, the tone). `parts` are the model request handler, the helper client, the recorder, the checkpointer, the settings (`maxDrafts`, `helperConfidenceLines`), optionally the guards (the brief's six conditions by default) and a listener. A new key starts a run; a run that stopped part-way continues from its last checkpoint, repeating no finished step; a finished run answers with what it saved and calls nothing. Answers with the email (greeting, body and sign-off), the run's key, how many drafts it took, what the helper gave (with the treatment its confidence earned, or that it gave nothing and why), the provider and the model. Raises `ModelFailedError`, `EveryDraftRejectedError`, `ConditionCouldNotRunError` or `SalutationInBodyError`, after the run has been recorded as failed. |
| `emailHistory(runKey, parts)` | `src/agent/email-graph.ts` | The email run's checkpoints, oldest first, each with the step whose result it holds. |
| `EmailParts`, `EmailRun`, `EmailSettings`, `WrittenEmail`, `EmailRunEvent`, `EmailStep` | `src/agent/email-graph.ts`, `src/agent/email-steps.ts` | What `writeEmail` takes, what it answers, what its listener is told (request, guards and hints events), and the names of its steps: `hints`, `prompt`, `write`, `guards`, and `rejected`, where a run whose every draft was rejected ends. |
| `ModelFailedError`, `EveryDraftRejectedError` | `src/agent/email-errors.ts` | The model gave no draft after the requester's retries (carries the draft's number and every attempt); every draft allowed was rejected (carries the last draft, with its text and issues, and how many drafts were written). |
| `runHello(run, parts)` | `src/agent/hello.ts` | Runs the graph under `run.runKey`, with `parts.checkpointer`. A key with no checkpoints starts a new run on `run.request`; a run that stopped part-way continues from its last checkpoint, without repeating the steps that finished; a finished run is not run again, and its saved answer is returned, its record untouched. The run is recorded as started, each model call stored under the step `hello`, and the run marked succeeded or failed. Answers with the text, the provider, the model and the number of attempts. A failure is the step's own error, after the run has been marked failed. |
| `HandlerChatModel` | `src/agent/handler-chat-model.ts` | A chat model to LangChain's interface that hands each call to the model request handler. System messages become the instructions, human messages the input. |
| `UnsupportedConversationError` | `src/agent/handler-chat-model.ts` | Thrown, before anything is sent, for a conversation the handler's request cannot carry (an answer from the model among the messages, or no human message). |
| `checkpointerFor(database)` | `src/agent/checkpointer.ts` | LangGraph's Postgres saver on the database's pool, with its tables brought up to date. |
| `Guard` | `src/agent/hello.ts` | The hook point for a guard: a name and `judge(state)`, whose verdict is added to the state under the guard's name. Each guard given is a step after `hello`. |
| `resumeHello(from, parts)` | `src/agent/hello.ts` | Runs the graph again from one checkpoint (`from`: the run's key and the checkpoint's id) and asks for nothing. The run's record is marked started again, then succeeded or failed. From a checkpoint with nothing left to run, answers with the saved answer and calls nothing. `RunNotFoundError` for a key no run has; `CheckpointNotFoundError` for an id the run does not have. |
| `rebuiltHelloCall(from, parts)` | `src/agent/hello.ts` | From any checkpoint, the prompt it holds and the call made with it (`provider`, `model`, `body`), as the handler would send it, without sending it. |
| `helloHistory(runKey, reading)` | `src/agent/hello.ts` | The run's checkpoints, oldest first, each with its id, the step whose result it holds, its time, the state then, and, on the copy a resumed run begins with, `resumedFrom`. `reading` is the saver and the guards the run had (`HelloReading`); no model is needed. |
| `helloAnswerOf(runKey, reading)` | `src/agent/hello.ts` | The answer text a run saved in its last checkpoint; `NoSavedAnswerError` when there is none. |
| `helloStoppedAt(runKey, reading)` | `src/agent/hello.ts` | The step a run's last checkpoint had still to run: where a failed run stopped. `NothingLeftToRunError` when nothing was left. |
| `savedCheckpointsIn(database)` | `src/agent/checkpointer.ts` | The saver on the database's pool, for reading only: it sets up no table, so opening it writes nothing. |
| `timelineOf(runKey, parts)` | `src/agent/timeline.ts` | A finished run's timeline from its key alone: its start and end, each span between them with its duration (the durations add up to the run's), and each stored call with when it was sent and answered. |
| `EmailState`, `EmailInputs`, `Tone`, `CompanyHints`, `HelperAnswer`, `RejectedDraft`, `DraftIssue` | `src/agent/email-state.ts` | The email graph's state: what the person typed, the helper's answer or that it failed and why, and the rejected drafts, oldest first, each with its number, its text and its issues. |
| `buildEmailPrompt(state)` | `src/agent/prompt/email-prompt.ts` | The email prompt for the state, as a `ModelRequest`: the fixed segments as its instructions, the varying ones as its input, in the order set by the caching decisions below. |
| `identitySegment`, `voiceSegment`, `emailFormSegment`, `backgroundSegment`, `instructionSegment`, `toneSegment`, `companyInfoSegment`, `turnHistorySegment`, `alertSegment` | `src/agent/prompt/<segment>.ts` | One segment each, from the state alone. An empty string means the segment is left out. |
| `treatmentOf(confidence, lines)`, `HintTreatment`, `HINTS_GIVEN` | `src/agent/confidence.ts` | Turns the helper's confidence into one of three treatments, and says which hints each gives the model. The reasoning for the lines is at the head of the file. |
| `AgentTool`, `ToolArgument`, `AVAILABLE_TOOLS`, `toolsSegment(tools)` | `src/agent/tools/tools.ts` | The tool module's stub: a tool's definition, the list of tools (empty), and the `tools` segment built from a list. |
| `withSalutation(body, inputs)`, `salutationFrame(inputs)`, `SalutationInBodyError` | `src/agent/salutation.ts` | The email as a person sees it: the greeting, the body and the sign-off. A body that already opens with a greeting or closes with a sign-off is refused. `salutationFrame` is the greeting and the sign-off alone, as the guards' frame. |
| `storeModelCall(recorder, where, call)`, `storeServiceCall(recorder, where, call)` | `src/agent/call-record.ts` | Stores every attempt of a finished call under a run and a step: exactly what was sent, the whole response, and when it was sent and answered. A model call is filed under its provider and model; any other call under the service it names, such as `helper`. |

## How it works

**The invariant.** Every call to a language model goes through `ModelRequestHandler`
(`plans/07-agentic-request-handler.md`). A graph step is never given a provider's chat model; it is
given `HandlerChatModel`, which subclasses LangChain's `BaseChatModel` and implements `_generate`
by calling `handler.complete`. So the requester's limits, the request log, the tally, the alerts
and the event stream all apply to a call made from inside the graph. The linter refuses an import
of a provider's package outside `src/model/providers/` ([model.md](model.md)).

**The record.** The chat model is given the handler's listeners when it is made. The graph's step
gives it one that stores the finished call with `storeModelCall`, so the call is in the database,
whole, before the step goes on, and a failure to store it fails the step.

**The prompt's segments.** Each segment is one file under `src/agent/prompt/`, a function from
the email graph's state to its text. Fixed texts and layouts live under `src/agent/prompts/`, so
the prompt can be read without reading code. A fixed segment's file is sent as written. A
`*.layout.md` file is filled with the state's values by `fillLayout` (`src/agent/prompt/layout.ts`,
the one place the `mustache` package is used, on single braces): `{name}` is a value, a block
between `{#name}` and `{/name}` is sent once per item of a list, once for a value that is
present, and not at all otherwise; values are sent unescaped and never read as layout, so a
draft holding braces reaches the model unchanged; the layout's opening HTML comment is not sent.
`readPromptText` finds the folder beside its own, so it reads `src/agent/prompts/` from the
source and `dist/agent/prompts/` from the compiled copy, into which `npm run build` copies every
file under `src/` that is not TypeScript (`scripts/copy-non-typescript-files.js`).

**The helper's confidence.** The treatment is chosen once, by `treatmentOf`, when the helper
answers, and kept with the answer in the state, so a resumed run builds the same prompt even if
the lines have changed since. `companyInfoSegment` sends the block of the layout the stored
treatment names: every hint as fact at or above the upper line, only the
industry and the kind of company as likely from the lower line up to the upper, and nothing else
known below the lower line, for a confidence that is missing, not a number, below 0 or above 1,
or when the helper failed. Hints are written in plain words (`src/agent/prompt/hint-words.ts`):
underscores become spaces, a few codes have their own spelling, true or false is yes or no, and a
list is joined by commas. A hint the helper did not return, returned as unknown, or returned as
an empty list is left out with its label; a treatment left with no hint to give is sent as
nothing else known. The strategy is in `README.md`, "How the tool handles confidence".

**A rejected draft.** `turnHistorySegment` sends every draft in the state, whole and as streamed,
oldest first, with the issues of each but the latest. `alertSegment` sends the latest draft's
number and every one of its issues. Both are empty before the first draft. Every draft in the
state is taken to be one the guards rejected, since the prompt is built only before a draft is
written.

**Caching.** The decisions below are written, with their reasons, at the head of
`src/agent/prompt/email-prompt.ts`, and each is held by a test in
`tests/agent/prompt/order.test.ts`. A provider reuses its work on the opening of a prompt it has
seen before, and charges less for that part, but only for an opening that is byte for byte the
same; so each decision keeps the opening the same for as long as possible.

1. The segments are sent in the order of how often they change: `identity`, `voice`,
   `email_form`, `background`, `instruction`, `tools`, then `tone`, `company_info`,
   `turn_history`, `alert`. The first six never change between runs; the rest change more often the later they come.
2. The first six are the request's instructions and the last four its input, the split the
   request handler already makes, with the instructions sent first.
3. `tone` is the first thing that varies. With two values, there are two openings in use, and
   every run of a tone shares its opening up to the company's details.
4. `turn_history` only grows, and `alert` comes last. A rewrite follows the previous request
   within seconds and matches it up to the history; `alert` is replaced on every rewrite, so
   nothing after it is lost. A third draft's request matches the second's to the end of the
   first draft's text.
5. Nothing that varies is written into a fixed segment: no name, date, run key or hint.
6. Segments are joined the same way every time: each trimmed, joined by one blank line, in the
   same order; an empty segment is left out and leaves no blank line.

One cache key per kind of request, and reading the count of cached input tokens from each
response, belong to the request handler and its providers ([model.md](model.md)), not to this
module.

**The tool module.** `src/agent/tools/tools.ts` defines a tool as a name, a description, its
arguments (each a name, a description, a kind and whether it must be given) and the code that
runs it; the definitions are not tied to one provider. `AVAILABLE_TOOLS` is empty, so the `tools`
segment is empty and left out. Nothing calls a tool's `run`.

**The greeting and the sign-off.** The model writes the body only. `withSalutation` puts "Hi",
the first word of the recipient's name and a comma on the first line, then a blank line, the
body trimmed of the space around it, a blank line, and the sign-off: "Best," for the direct tone
and "Warm regards," for the warm one, then "Raphie". It refuses a body whose first line, or whose
last or second-to-last line, ends with a comma, or whose last line is the sender's name: the
shapes a greeting and a sign-off take.

**The email graph** (`src/agent/email-graph.ts`, its steps in `src/agent/email-steps.ts`).
`START`, then `hints`, `prompt`, `write`, `guards`; after `guards`, a passed draft goes to `END`,
a rejected one back to `prompt` while fewer than `maxDrafts` drafts have been written, and
otherwise to `rejected`. The state holds the inputs, the helper's answer, the rejected drafts
(each step adds to the list), the request for the next draft, the draft written last and whether
it passed. Each step is one function from the state to an addition to it:

- `hints` tells the listener the helper is being asked, asks it through the helper client, and
  stores the call under `hints`. An answer is kept with the treatment `treatmentOf` gives its
  confidence under the settings of that moment. A `HelperUnavailableError` is kept as the reason
  there are no hints, and the run goes on; any other error fails the run. Either way the listener
  is told what the step found.
- `prompt` builds the request with `buildEmailPrompt` from the inputs, the helper's answer and the
  rejected drafts, nothing else, so a rewrite comes from the checkpointed state.
- `write` sends that request through a `HandlerChatModel` made for the call, so the handler's
  stream, limits, record and alerts apply, and stores the call under `write`. The request's text
  events and its last event are kept in the state as the draft's stream; the body is the text
  they carry. The body is put in its greeting and sign-off by `withSalutation`, which refuses a
  body that already holds one. A request the requester gave up on becomes `ModelFailedError`.
- `guards` hands the guards the kept stream, replayed, with the greeting and the sign-off as the
  frame, so the conditions count the email a person will see. Their four events go to the
  listener. A rejected draft joins the state with its issues, each turned into the rule and the
  part that broke it with what is wrong, as the prompt's `turn_history` and `alert` show them.
- `rejected` raises `EveryDraftRejectedError` from the state. It is a step of its own so that the
  last draft and its issues are checkpointed first: run again, the run raises the same failure
  and calls nothing.

The guards read a replay of the stream, not the stream as it arrives, so that a draft paid for is
checkpointed before it is checked, and a resumed run checks it without asking the model again.
The guards' streaming event therefore comes once the model has finished the draft, not at its
first token.

**The hello graph.** `StateGraph` over a state of three fields, the request, the answer and the guards'
verdicts, with the node `hello` after `START`, then one node per guard, then `END`. It is built
for each run, because its chat model's listener is bound to the run's key, and compiled with the
checkpointer. To read a run, the same graph is compiled with a step in place of the model's that
raises if it is ever run: LangGraph needs the graph's shape to say which step a checkpoint had still
to run, and reading needs no model, so no key.

**Checkpoints** (`src/agent/checkpointed-run.ts`). The run's key is the checkpointer's thread.
LangGraph saves a checkpoint for the input as given, one when its own first step (`START`) has
written it into the state, and one after each step; a later one never replaces an earlier one.
Each carries `ts`, the UTC time to the millisecond at which LangGraph made it; that is the time
the timeline uses, so no time is added to the metadata. Whether a run has finished is read from
its last checkpoint: nothing left to run. Every step waits for its checkpoint to be saved before
the next one starts (LangGraph's own default saves it while the next step runs). `runCheckpointed`
takes the run's key, what the run's record keeps as its input, and the state a new run starts
from; the hello graph and the email graph both run through it.

**Resuming from a checkpoint** invokes the graph with no input and the checkpoint's id beside the
thread. LangGraph then begins a new branch under the same thread: a copy of that checkpoint, marked
`fork` in its metadata, then one after each step that runs. The older checkpoints are kept. Because
the history holds both branches, the step a checkpoint holds is read from its parent (the
checkpoint it was made from), and a copy takes the step of the checkpoint it copies. The prompt of
the first checkpoint is not yet in the state: LangGraph keeps the input under its first step
(`START`), and `rebuiltHelloCall` reads it there. The state holds what the run was asked and what
it found, never the model's key.

**Known limit: secrets in checkpoints.** The checkpoint tables are not searched for the program's
secrets, unlike the request log and the recorder's rows (OPEN-27, resolved as a known limit in
`plans/90-open-questions.md`). The saver's serializer is LangGraph's own, unchanged, so a checkpoint
stays exactly what was sent and a resume can rebuild its call from it. The model is never given
the key, so it has nothing to repeat; a secret reaches a checkpoint only if a person types it into
a prompt or a faulty service echoes it.

**The timeline** (`src/agent/timeline.ts`) puts the run's start, its checkpoints and its end in
order. The span up to the first checkpoint is `starting`; each later span is named for the step
whose result the checkpoint at its end holds; the last, up to the run's end, is `finishing`.
Every time is from the program's clock, so the spans add up to the run exactly.

## Uses

- `@langchain/langgraph` for the graph, `@langchain/core` for messages and the chat model
  interface, `@langchain/langgraph-checkpoint-postgres` for the saver; all are imported only in
  `src/agent/`.
- `mustache`, to fill the layouts; imported only in `src/agent/prompt/layout.ts`.
- [Configuration](config.md): the `ConfidenceLines` type. [Model requests](model.md): the
  `ModelRequest` type the prompt is returned as.
- [Model requests](model.md): the handler. [The database](database.md): `RunRecorder`.
  [Events](events.md): the listeners' types, the event names and the hints events.
- [The helper client](helper.md): `GoToMarketHelper`, `HelperUnavailableError`, `CompanyHints`.
- [The guards](guards.md): `Guards`, `BRIEF_CONDITIONS`, `EmailFrame`, `ConditionCouldNotRunError`.
- [The requester](requester.md): the three request failures, which the write step names as the
  model's.

## Used by

- [The command line](cli.md): `src/cli/test-model.ts` makes the saver, runs `runHello` and prints
  its answer; `src/cli/resume.ts` runs `resumeHello`; `src/cli/list-checkpoints.ts` reads
  `helloHistory`; `src/cli/show-email.ts` reads a run's saved answer and where it stopped.
- `tests/agent/`, with `tests/support/email-graph.ts` for the email graph's tests. No command
  calls `writeEmail` yet; the `write-email` command (`plans/02-command-line.md`) and the smoke
  suite (`plans/15-smoke-and-evals.md`) are to.

## Configuration and data

It reads no settings itself. The email graph is handed `maxDrafts`, which `readSettings` reads
from `GUARDS_MAX_DRAFTS` (3 by default), and the confidence lines, from `HELPER_CONFIDENCE_HIGH`
and `HELPER_CONFIDENCE_LOW` (0.7 and 0.4 by default), from which the treatment kept with the
helper's answer is drawn. It reads the files under `src/agent/prompts/` once, when each segment's module is
loaded. What it writes goes through `RunRecorder` into `pipeline_runs` and
`api_responses`, and through the saver into the checkpointer's own tables.
