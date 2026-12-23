# Agent

[← Architecture index](README.md) · Plan: [plans/10-agent.md](../../plans/10-agent.md)

## Purpose

Runs the model pipeline as a LangGraph graph. Today the graph is a stub with one step that asks
the model to say hello; it stands where the real pipeline will stand, so the path from the
command to the model and the database is exercised before any real step exists.

## Public interface

| Name | File | What it does |
|---|---|---|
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
| `storeModelCall(recorder, where, call)` | `src/agent/call-record.ts` | Stores every attempt of a finished model call under a run and a step: exactly what was sent, the whole response, and when it was sent and answered. |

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

**The graph.** `StateGraph` over a state of three fields, the request, the answer and the guards'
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
its last checkpoint: nothing left to run.

**Resuming from a checkpoint** invokes the graph with no input and the checkpoint's id beside the
thread. LangGraph then begins a new branch under the same thread: a copy of that checkpoint, marked
`fork` in its metadata, then one after each step that runs. The older checkpoints are kept. Because
the history holds both branches, the step a checkpoint holds is read from its parent (the
checkpoint it was made from), and a copy takes the step of the checkpoint it copies. The prompt of
the first checkpoint is not yet in the state: LangGraph keeps the input under its first step
(`START`), and `rebuiltHelloCall` reads it there. The state holds the request and the answer, never the
model's key.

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
- [Model requests](model.md): the handler. [The database](database.md): `RunRecorder`.
  [Events](events.md): the listener's type.

## Used by

- [The command line](cli.md): `src/cli/test-model.ts` makes the saver, runs `runHello` and prints
  its answer; `src/cli/resume.ts` runs `resumeHello`; `src/cli/list-checkpoints.ts` reads
  `helloHistory`; `src/cli/show-email.ts` reads a run's saved answer and where it stopped.
- `tests/agent/`.

## Configuration and data

It reads no settings. What it writes goes through `RunRecorder` into `pipeline_runs` and
`api_responses`, and through the saver into the checkpointer's own tables.
