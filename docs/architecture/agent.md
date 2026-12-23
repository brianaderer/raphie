# Agent

[← Architecture index](README.md) · Plan: [plans/10-agent.md](../../plans/10-agent.md)

## Purpose

Runs the model pipeline as a LangGraph graph. Today the graph is a stub with one step that asks
the model to say hello; it stands where the real pipeline will stand, so the path from the
command to the model and the database is exercised before any real step exists.

## Public interface

| Name | File | What it does |
|---|---|---|
| `runHello(run, parts)` | `src/agent/hello.ts` | Records the run under `run.runKey` as started, runs the graph on `run.request`, stores each model call under the step `hello`, marks the run succeeded or failed, and answers with the text, the provider, the model and the number of attempts. A failure is the handler's own error, after the run has been marked failed. |
| `HandlerChatModel` | `src/agent/handler-chat-model.ts` | A chat model to LangChain's interface that hands each call to the model request handler. System messages become the instructions, human messages the input. It is made with the kind of request it asks (`requestKind`), one per step; the hello step's kind is its step name, `hello`. |
| `UnsupportedConversationError` | `src/agent/handler-chat-model.ts` | Thrown, before anything is sent, for a conversation the handler's request cannot carry (an answer from the model among the messages, or no human message). |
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

**The graph.** `StateGraph` over a state of two fields, the request and the answer, with one node,
`hello`, between `START` and `END`. It is built for each run and has no checkpointer yet
(`plans/11-checkpointer.md`).

## Uses

- `@langchain/langgraph` for the graph, `@langchain/core` for messages and the chat model
  interface; both are imported only in `src/agent/`.
- [Model requests](model.md): the handler. [The database](database.md): `RunRecorder`.
  [Events](events.md): the listener's type.

## Used by

- [The command line](cli.md): `src/cli/test-model.ts` runs `runHello` and prints its answer.
- `tests/agent/`.

## Configuration and data

It reads no settings. What it writes goes through `RunRecorder` into `pipeline_runs` and
`api_responses`.
