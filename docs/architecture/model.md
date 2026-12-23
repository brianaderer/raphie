# Model requests

[← Architecture index](README.md)

## Purpose

`src/model/` is the one way the tool asks a language model for something. It picks a provider and
a model, has the requester make the request, and keeps figures on how each model does.

## Public interface

| Name | File | What it does |
|---|---|---|
| `ModelRequestHandler` | `src/model/handler.ts` | `complete(request, listeners?)` answers with the text, the provider, the model, the request's id and the attempts. `listeners.onEvent` is told of each event; `listeners.onCallFinished` is handed the `FinishedModelCall` once the request has ended, answered or not, before `complete` answers or fails. `figures()` gives the tally's figures for every model that could be chosen. |
| `FinishedModelCall` | `src/model/handler.ts` | The provider, the model, the request, exactly what was sent (`sent`, as the provider describes it) and every attempt. |
| `ModelRequest`, `ModelProvider` | `src/model/provider.ts` | What is asked (`kind`, `instructions` and `input`), and what a provider must supply: its name, models, limits, its caching switch (`promptCaching`), the operation for one call, how to read the text out of an answer, and how to read the cached input tokens out of one (`cachedInputTokensOf`). |
| `OpenAiProvider`, `OPENAI_LIMIT_SETTINGS` | `src/model/providers/openai.ts` | The one provider, made with its key, limits, address and caching switch; and the variables that set its limits. |
| `ModelChooser`, `FirstCandidateChooser` | `src/model/chooser.ts` | How a model is chosen. The installed chooser takes the first candidate. |
| `ModelCallTally` | `src/model/tally.ts` | `record(call)` and `figuresFor(provider, model)`. |
| `ModelAnswerEmptyError`, `NoModelAvailableError` | `handler.ts`, `chooser.ts` | The model answered with no text; there was no model to choose. |

`complete` also raises the requester's three errors ([requester.md](requester.md)).

## How it works

**The handler** is made from its parts: the providers, the chooser, the tally, the alerter and the
requester. For each request it asks the chooser for a provider and model, and hands the
requester that provider's operation and limits. Every event is passed on to the caller first. If it
is a finished attempt, it is then reported to the alerter and added to the tally, in that order, so
nothing that goes wrong in the tool's own records can cost the caller an event. This is done even when
the caller's listener throws. An alert can be raised by an attempt that is then retried; its detail
gives the attempt's outcome, and its status and error text when it has them.

**A finished call.** When the request ends, whether it was answered, failed, or answered with no
text, `onCallFinished` is awaited with every attempt, so a caller that keeps a record of the call
has it whole before it is told the outcome. If keeping that record fails, the completion fails
with that error. A request that failed before its first attempt has nothing to hand over.

**The limits.** The OpenAI provider states none of the requester's four limits. Each one whose
variable is set is passed with the request; the others are the requester's own.

**The OpenAI provider** calls the Responses API through the `openai` package, asking for a stream.
The package's own retries are off, so each attempt the requester counts is one call. It
describes what it sends exactly: the body the package sends, and the request's two marks as
headers; only the key and the headers the package adds of its own are left out. Each piece of
text is handed on as it arrives. The attempt succeeds when the API says the response is complete,
and its outcome holds the whole response. The model is `gpt-5.5`.

**An answer the service gives up on.** The API can end a stream by saying that the response failed, or
that it is incomplete (a length limit or a filter cut it short). Both make a failed attempt whose
error states the service's reason, and which holds the response. A failed one is retried. An
incomplete one is not, because the same request would be cut short the same way. If text had already
been handed on, neither is retried ([requester.md](requester.md)). The service's
reason is in the alert and, for an incomplete one, in the message of the error raised. A stream that
stops without any of these endings counts as a failed connection.

**An empty answer.** When a completed response holds no text, `complete` raises
`ModelAnswerEmptyError`. The attempt itself counts as a success in the tally, and this error does
not carry the attempts (OPEN-16 in `plans/90-open-questions.md`).

**Caching.** A model request names its `kind`: the caller's name for a sort of request, the same
on every request built from the same instructions. `instructions` is for what is the same on every
request of a kind and `input` for what varies; the OpenAI provider sends `model`, `instructions`,
`input` in that order, so every request of one kind opens with the same bytes. The code does not
check that a caller keeps varying text out of `instructions`. The kind itself is never sent as a
field of its own.

Whether caching is on is a switch on each provider (`promptCaching`), which the handler reads from
the provider it chose for the request; no caller sets it. For OpenAI it is `OPENAI_PROMPT_CACHING`,
on unless set to `off`.

- On: the request carries `prompt_cache_key`, set to the request's kind, and the handler reads the
  input tokens served from the cache out of the attempt's response
  (`usage.input_tokens_details.cached_tokens`) and keeps them in that attempt's tally entry as
  `cachedInputTokens`. An attempt whose response reports no usage, such as a 503, has no figure.
- Off: no key is sent and no figure is kept. The order of the request is the same.

What OpenAI does on its own, confirmed on 2026-12-23: its prompt-caching guide says "Prompt caching
is enabled by default for supported OpenAI models", and that a key "influence[s] routing; [it does]
not pin requests to a machine or guarantee a cache hit". So off means this tool stops asking for
the routing and stops measuring; OpenAI may still serve a long enough opening from its cache. The
guide gives the minimum cacheable length as 1,024 tokens for GPT-5.6 and later and says it varies
for earlier models; the tool's model is `gpt-5.5`. The field names are those of the installed
`openai` package (7.82.1), `node_modules/openai/resources/responses/responses.d.ts`:
`prompt_cache_key` on the request and `ResponseUsage.InputTokensDetails.cached_tokens` on the
response, which arrives in the stream's `response.completed` event.

How the handler gets the response for the tally: it wraps the provider's operation in one that
keeps the outcome of the attempt that ended last. The requester tells of an ended attempt as soon
as that attempt returns, so the kept outcome is that attempt's when the tally entry is written.

**The tally** is kept in files because one run makes about one request, too few to judge by. It
appends one JSON line per attempt (with `cachedInputTokens` when caching is on and the answer gave
the figure) and works out, over the last 7 days, the calls, failures, share
that failed, median time and slowest time. Nothing chooses a model by these figures yet. A line that
cannot be read, such as one cut short when the program was stopped, is passed over. A tally that cannot
be written says so once on standard error and does not stop the request.

**The invariant.** Every call to a language model goes through the handler
(`plans/07-agentic-request-handler.md`). The linter holds it: `biome.json` refuses an import of
`openai`, or of any other package that talks to a model service, anywhere but
`src/model/providers/`, tests included, so `npm run check` fails. `tests/model/model-boundary.test.ts`
proves that rule bites.

## Uses

- `openai`, only in `src/model/providers/openai.ts`, held there by the linter.
- [The requester](requester.md), [alerts](alerts.md), [events](events.md), and types from
  [configuration](config.md).

## Used by

- [The command line](cli.md): `test-model` puts the handler together and hands it to
  [the agent](agent.md), whose chat model calls it and stores each finished call in
  [the database](database.md).

## Configuration and data

- `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_PROMPT_CACHING` and the five `OPENAI_` limits
  ([config.md](config.md)). The command line reads them and hands them in.
- `model-calls-<YYYY-MM-DD>.log` (UTC) in the log's folder. It holds figures only; what was said is
  in the request log. Nothing deletes or rotates it.

The tests are in `tests/model/`. They use a local server that replays the shape of a real OpenAI
stream, its usage block included (`tests/support/openai-stream.ts`), and make no call to OpenAI.
