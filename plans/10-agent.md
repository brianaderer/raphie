# 10 — Agent (DRAFT)

[← Index](00-index.md) · [07 Agentic request handler](07-agentic-request-handler.md) · [11 Checkpointer](11-checkpointer.md) · [12 Guards](12-guards.md) · [02 Command line](02-command-line.md) · [Open questions](90-open-questions.md)

## Goal

The module that runs the model pipeline: the steps the tool takes from its input to its
output, as a graph. It is built on LangGraph, with LangChain for the pieces a graph's steps
are made of.

For now it is a stub: a graph with one step that asks the model to say hello. The command
line's `test-model` is re-hooked to run that graph, so the path a real pipeline will take
(command, graph, model, back to the screen) exists and is exercised before any real step is.

## Flow

```mermaid
flowchart TD
  C[test-model] --> G[the agent runs the graph, under the run's key]
  G --> H[step hello: ask the model to say hello]
  H --> M[model call]
  M -- answered --> T[the text is put in the graph's state]
  M -- "fails after the requester's retries" --> X[the step fails; the graph ends failed; the failure carries each attempt]
  T --> E[graph ends]
  E --> P[the command prints the text, the provider, model and attempts]
  H -. events and tokens as they happen .-> P
```

## Data model

**The graph's state**: what is carried from step to step. For the stub: the prompt, and the
model's text. It grows as real steps are added; it is what the checkpointer saves
(`plans/11-checkpointer.md`).

**The run's key**: one per run of the graph, the idempotency key that the checkpointer and
the database file everything under.

## Edge contracts

**Packages** *(proposed)*: `@langchain/langgraph` for the graph, `@langchain/core` for
messages and the chat model interface. Both are imported only inside `src/agent/`.

**The agent** (`src/agent/`): `runHello(prompt, onEvent)` builds and runs the graph and
returns the text with the provider, model and attempts. As built it is
`runHello({ runKey, request }, { handler, recorder, onEvent })`: the command makes the run's key
and the parts, and the agent records the run and stores each model call under the step that
made it (`plans/09-database.md`). A real pipeline is a new graph
beside it, not a change to this one.

**The model call inside a step** goes through the agentic request handler, as every model
call does (the invariant of `plans/07-agentic-request-handler.md`). A graph step is given a
chat model of our own, written to LangChain's chat model interface, that hands each call to
the handler. LangGraph sees an ordinary chat model; underneath, the requester's limits, the
log, the tally, the alerts and the event stream apply. LangChain's own OpenAI chat model is
not used. A LangChain feature that needs more of the interface (tool calling, structured
output) is passed through this class when a step first needs it.

**The command line**: `test-model` calls the agent in place of calling the handler. What it
prints does not change: the request's events, the text as it arrives, then the provider, the
model, the attempts and the tally.

## Tests

Written first, against a local server speaking the provider's wire format
(`tests/support/openai-stream.ts`):

- `tests/agent/hello.test.ts`: the graph returns the model's text; the model is asked
  exactly once; a 503 then a 200 still returns the text; when the model fails, the run fails
  and carries the attempts; events and tokens reach the listener in order; the prompt reaches
  the model as input, with fixed instructions ahead of it (`plans/07`, caching); the call is in
  the request log, the tally and before the alerter, which shows it went through the handler.
- `tests/cli/test-model.test.ts`: every existing case still holds with the command re-hooked,
  and one more shows the call went through the graph (the run has a key, and it is printed).

## Rollout

1. The packages, the stub graph and its tests.
2. `test-model` re-hooked. Check: `npm run cli -- test-model` prints a hello from the real
   model, and the log holds the call.
3. The checkpointer is attached (`plans/11-checkpointer.md`).

## Open in this plan

Nothing is logged as open. The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: OPEN-11: a step's model call goes through the agentic request handler, by way of
  a chat model of our own written to LangChain's interface. All model calls go through the
  handler.
- 2026-12-23: The agent module is built on LangGraph and LangChain.
- 2026-12-23: For now the agent is a stub that makes one hello-world model call, and the
  command line's `test-model` is re-hooked to it.

## Change log

- 2026-12-23: The checkpointer attached (rollout step 3; `plans/11-checkpointer.md`), in the
  commit that adds this entry. The hello graph also runs the guards it is given, as steps after
  the model's, the hook point for `plans/12-guards.md`; with none given it is the one step.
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
