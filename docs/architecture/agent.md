# Agent

[← Architecture index](README.md) · Plan: [plans/10-agent.md](../../plans/10-agent.md)

## Purpose

Runs the model pipeline as a LangGraph graph. Today the graph is a stub with one step that asks
the model to say hello; it stands where the real pipeline will stand, so the path from the
command to the model and the database is exercised before any real step exists.

It also holds the helper mock's model step, the company analysis (`plans/14-helper-mock.md`): a
second one-step graph that asks the model to make up six of the go-to-market hints about one
company (every field but the confidence, which the mock draws).

## Public interface

| Name | File | What it does |
|---|---|---|
| `runHello(run, parts)` | `src/agent/hello.ts` | Records the run under `run.runKey` as started, runs the graph on `run.request`, stores each model call under the step `hello`, marks the run succeeded or failed, and answers with the text, the provider, the model and the number of attempts. A failure is the handler's own error, after the run has been marked failed. |
| `HandlerChatModel` | `src/agent/handler-chat-model.ts` | A chat model to LangChain's interface that hands each call to the model request handler. System messages become the instructions, human messages the input. |
| `UnsupportedConversationError` | `src/agent/handler-chat-model.ts` | Thrown, before anything is sent, for a conversation the handler's request cannot carry (an answer from the model among the messages, or no human message). |
| `analyseCompany(company, parts)` | `src/agent/company-analysis.ts` | Runs the company analysis graph once: sends the fixed instructions in `src/agent/prompts/company-analysis.md` and one line each for the company's name and description (whichever the request carried) through `HandlerChatModel`, and answers with the six facts. Fails as the model call fails, or with `CompanyAnswerMisfitError`. `parts` is the handler and an optional event listener. |
| `COMPANY_ANALYSIS_STEP` | `src/agent/company-analysis.ts` | `analyse`, the step's name in the graph. |
| `companyFactsSchema`, `CompanyFacts`, `factsInAnswer(text)` | `src/agent/company-hints.ts` | The strict `zod` schema of the six facts (no `unknown` value in any set, at least one region, no other field), its type, and the facts in a model's text: parsed as JSON and checked against the schema. |
| `CompanyAnswerMisfitError` | `src/agent/company-hints.ts` | The model's answer was not JSON, or not the six facts; the message names what did not fit, in `zod`'s words. |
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

**The company analysis.** The same shape: a state of the company and the facts, one node,
`analyse`. The instructions are read once, when the module loads, from the file beside it, so the
text sent is the reviewed prompt byte for byte; `npm run build` copies `src/**/prompts/` into
`dist/` (`scripts/copy-prompts.js`), because the compiler emits only JavaScript. The model's text
is parsed as JSON and checked against the schema; a value outside its field's set (`unknown`
included), a missing field, an empty region list, or a field the schema does not name (a
`confidence` included) fails the analysis. Unlike
the hello graph it has no run recorder: its calls are in the request log whole, and not in the
database (OPEN-43 in `plans/90-open-questions.md`).

**The email's prompt, drafted and not used yet.** Every other file in `src/agent/prompts/` is draft
text for the graph that will write the email (`plans/10-agent.md`): the fixed segments `identity.md`,
`voice.md`, `background.md` and `instruction.md`, one text for each tone (`tone-direct.md`,
`tone-warm.md`), and three layouts for the parts filled in on each run (`company-info.layout.md`,
`turn-history.layout.md`, `alert.layout.md`). No code reads them. The build copies them into `dist/`
with the rest of the folder. How the helper's confidence will be handled is in `README.md`, under "How
the tool handles confidence"; no code applies that yet either.

**Prompts are not reformatted.** `biome.json` leaves Markdown under `src/` out of the formatter and the
linter, so the text a model reads changes only when a person changes it.

## Uses

- `@langchain/langgraph` for the graph, `@langchain/core` for messages and the chat model
  interface; in `src/`, both are imported only in `src/agent/`.
- `zod`, for the facts' schema, in `src/agent/company-hints.ts`, which imports nothing from
  LangChain.
- [Model requests](model.md): the handler. [The database](database.md): `RunRecorder`.
  [Events](events.md): the listener's type.

## Used by

- [The command line](cli.md): `src/cli/test-model.ts` runs `runHello` and prints its answer;
  `src/cli/helper-stand-in.ts` gives `analyseCompany` to the helper mock.
- [The helper mock](helper-mock.md) names `CompanyAnswerMisfitError`.
- `tests/agent/`.

## Configuration and data

It reads no settings. What the hello graph writes goes through `RunRecorder` into `pipeline_runs`
and `api_responses`. The company analysis writes nothing itself. Its prompt is
`src/agent/prompts/company-analysis.md`.
