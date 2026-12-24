# 07 — Agentic request handler (DRAFT)

[← Index](00-index.md) · [01 Requester](01-requester.md) · [03 Request log](03-request-log.md) · [08 Alerts](08-alerts.md) · [Open questions](90-open-questions.md)

## Goal

One module through which the tool asks a language model for something. It wraps the requester
(`plans/01-requester.md`) and adds what a model request needs beyond an HTTP request: which
provider, and which of that provider's models.

A **provider** is a module handed to the handler when it is made. Each provider holds the list
of models it offers. Today there is one provider with one model.

The handler keeps a count of how fast and how often each provider and model answers or fails,
and can read those figures back, so that a later version can choose a model or a provider by
them. That choosing is not switched on: the parts it needs are built, and the one installed
choice is "the only one there is".

A model request that takes over 5 seconds, or fails, raises an alert (`plans/08-alerts.md`).

## Invariant

**Every call to a language model goes through this handler.** No other code in the tool calls
a model: not a graph step, not a LangChain component, not a command, not a script. That is
what makes the record complete: every model call is in the request log with what was sent and
what came back, in the tally, and in front of the alerter, so when something goes wrong it
can be seen whole.

How it is held *(proposed)*: a provider's package (`openai`, and any LangChain package that
talks to a model service) may be imported only under `src/model/providers/`, enforced by a
lint rule that fails `npm run check`; and a test fails if any file outside that folder
imports one.

**A test never calls a live model**, with one exception: the hot and record paths of the
end-to-end tests (`plans/16-end-to-end-tests.md`) call the real model on purpose, run by a person
and refused in CI. No test that `npm test` or CI runs calls a live model. When a test needs what a
real model said, that call is made once, on purpose, and recorded: the request as sent and the whole answer as it arrived,
streamed events included. The test suite plays the recording back, so it runs offline, costs
nothing and gives the same result every time. Two things follow:
- the recordings can be made again, when a prompt or a model changes;
- the same recorded requests can be sent to live models by hand from the command line, a
  chosen number of times against a chosen set of models, to see how repeatable a model's
  answers are.

How it is built: the first of it is the end-to-end module of `plans/16-end-to-end-tests.md`.
Recordings are files under `tests/e2e/recordings/`, one per case, holding every exchange of the
case in order; a local server plays them at the provider's address setting, `OPENAI_BASE_URL`,
so the real provider and handler run against them. Recording again is `npm run
test:e2e:record`, and a recording that holds the value of a secret setting is not written.
*(Proposed, not built: one command to replay recorded requests against live models a chosen
number of times and print how the answers compare.)* This replaces the earlier proposal of
files under `tests/recordings/`, one per call, played by a provider standing where the OpenAI
provider stands.

## Flow

```mermaid
flowchart TD
  A[caller asks for a completion] --> C[chooser picks a provider and model, given the candidates and the tally's figures]
  C -- no candidate --> E0[fail: no model is available]
  C --> P[provider builds the request for that model]
  P --> R[requester sends it under that provider's limits: time per attempt, attempts, total, first wait]
  R --> T{each attempt ends}
  T --> L[request log: what was sent and what came back, whole]
  T --> Y[tally: provider, model, duration, outcome]
  T --> W[alerter: reported with its duration and whether it failed]
  T -- answered --> K[provider reads the text out of the response]
  K --> OK[answer: text, provider, model, duration, attempts]
  K -- the response has no text --> F
  T -- failed, budget left --> R
  T -- failed, budget spent or rejected --> F[fail: carries every attempt's outcome]
```

## Data model

**Model request**: the kind of request, named by the caller, and the instructions and the
input, as text. Nothing provider-specific. A graph step names its kind once, on the chat model
it asks through (`src/agent/handler-chat-model.ts`); the hello step's kind is `hello`.

**Prompts are structured to support caching.** A provider can reuse its work on the opening of
a prompt it has seen before, and charges less for that part. So a model request is built with
what is the same on every request first, and what varies last:

- `instructions` holds only what does not change between requests of the same kind. Nothing
  that varies is written into it: no name, no date, no request id, no value from the helper.
- `input` holds everything that varies, and within it the parts that vary least come first.
- The provider sends the instructions ahead of the input, unchanged and in the same order
  every time.
- Requests of the same kind carry the same cache key, so the provider groups them
  *(proposed: the caller names the kind, and the key is derived from it)*.
- How many of a request's input tokens were served from the cache is read from the response
  and kept in the tally with the attempt *(proposed)*, so whether caching is working is a
  figure and not a guess.

A provider caches only above a minimum prompt length, so a short prompt is not cached however
it is arranged; the structure costs nothing in that case.

**Caching is a switch on the provider.** Each provider's module says whether caching is on
for it, as it says its limits, and the handler reads the switch from the provider it chose
for a request. No caller sets it and no caller knows it. *(Proposed: the OpenAI provider's
switch is the variable `OPENAI_PROMPT_CACHING`, on unless set to off.)*

- On: the provider sends whatever its service needs for a prompt's opening to be reused (for
  OpenAI, the cache key), and reads the cached-token count out of each response.
- Off: the provider sends none of that, and no cached-token figure is recorded.
- The order of a request (what is fixed first, what varies last) is the same either way: it
  is the caller's arrangement and costs nothing when the switch is off.

Confirmed on 2026-12-23, when this was built: OpenAI reuses a prompt's opening on its own. Its
prompt-caching guide (developers.openai.com/api/docs/guides/prompt-caching) says "Prompt caching
is enabled by default for supported OpenAI models", and that a key "influence[s] routing; [it
does] not pin requests to a machine or guarantee a cache hit". So off means only that this tool
stops asking for the routing and stops measuring; OpenAI may still serve the opening from its
cache. The names are those of the installed `openai` package (7.82.1): the request's
`prompt_cache_key`, and the response's `usage.input_tokens_details.cached_tokens`, which a
stream carries in its `response.completed` event. The guide gives the minimum cacheable length
as 1,024 tokens for GPT-5.6 and later and says it varies for earlier models; the tool's model is
`gpt-5.5`. How the agent arranges its
prompt for caching, and why, is in `plans/10-agent.md`, Caching.

**Model answer**: the text, with the provider, the model, the duration and the attempts.

**Model embeddings**: one vector per text, in the order of the texts, with the provider, the
model, the request's id, the duration (from the first attempt sent to the last answered) and the
attempts.

**Provider** (an interface; one class per provider, handed to the handler):
- its name;
- its list of models, each with the name the provider knows it by;
- its limits (below);
- how to make a request for one of its models, and how to read the text out of the response;
- its **embedding models**, the models that turn text into vectors, in a list of their own
  (`plans/15-smoke-and-evals.md`). A model is defined by the list it is in: `models` write,
  `embeddingModels` embed, so the chooser is only ever handed the candidates of one kind
  *(proposed: two lists, the smallest change that says what each model is for)*;
- how to make one embeddings request for a list of texts, and how to read the vectors out of the
  response, one per text, in the order of the texts.

There is one provider, OpenAI, with one model that writes, `gpt-5.5`, and one that embeds,
`text-embedding-3-small`, which `OPENAI_EMBEDDING_MODEL` replaces. Which model is fixed when the provider is built,
from the models the supplied key can reach *(proposed)*; the brief names none.

**Chooser** (an interface): given the candidates (every model of every provider) and the
tally, returns one. The installed chooser returns the only candidate. No chooser that rotates
is written until the rule for rotating is decided.

**Tally** (the special logger): one entry per attempt on a model: the time, the provider, the
model, the duration and the outcome. It answers, per provider and model: calls, failures, the
share that failed, the median duration and the slowest.

The tally is durable *(proposed)*: its entries are appended to `logs/model-calls-<UTC day>.log`
as JSON lines, and figures are read from the files of the last 7 days. One run of the tool
makes about one model request, so figures held only in memory would never have enough in them
to decide by. Like every log, the files are never rotated or deleted.

**A provider's limits**: set in the provider's module and handed to the requester with each
request. They are the requester's four limits, and the duration over which a request raises
an alert. Every one of the four is optional: a limit the provider does not set is the
requester's own, from the environment (`plans/01-requester.md`). The OpenAI provider states
none of the four itself; each is set only by its variable:

| Variable | What it sets | When unset |
|---|---|---|
| `OPENAI_ATTEMPT_TIMEOUT_MS` | time allowed for one attempt | the requester's |
| `OPENAI_MAX_ATTEMPTS` | attempts before the request fails | the requester's |
| `OPENAI_TOTAL_BUDGET_MS` | time allowed for the whole request | the requester's |
| `OPENAI_FIRST_BACKOFF_MS` | wait before the second attempt | the requester's |
| `OPENAI_SLOW_ALERT_MS` | duration over which a request raises an alert | 5000 |

The requester's own limits are the ones read from `HELPER_ATTEMPT_TIMEOUT_MS`,
`HELPER_MAX_ATTEMPTS`, `HELPER_TOTAL_BUDGET_MS` and `HELPER_FIRST_BACKOFF_MS`, named for the
helper because it was the requester's first user.

## Edge contracts

**The requester** (`src/requester/requester.ts`) takes limits with a request. `sendRequest`
accepts, beside the request, any of the four limits; each one given replaces the value from the
environment for that request only. The handler passes the chosen provider's limits this way. A request
sent with none behaves as it does now.

**The handler** (`src/model/handler.ts`): made from the providers, the chooser, the tally, the
alerter and the logger. The limits come from the provider chosen for each request. `complete(modelRequest)` returns a model answer or
raises a failure that carries every attempt.
`embed(texts)` returns model embeddings, or raises a failure that carries every attempt: the
requester's own, or, when the answer does not hold one vector per text, one that says how many
it held. It chooses among embedding models only, and runs under the same limits, retries, record,
tally and alerts as a completion. The answer is not streamed: the caller is told the request's
status events and no tokens.

**A provider** (`src/model/providers/`): the only place that knows a provider's wire format
and the only place its package is imported. The handler selects a provider and hands the
requester what that provider supplies: its limits, and the operation that makes one call to
one of its models. The requester does the whole request: it runs that operation under the
limits, retries it, records every attempt, and emits the request's events. The OpenAI provider's
operation calls through the `openai` package, with the package's own retries turned off and its
time limit left to the requester, so every attempt is the requester's.

**Events** (`plans/01-requester.md`, Streaming): the handler passes on the requester's stream
unchanged: status events while the request is under way, then the model's text as token
events. The command line reads that one stream.

**The record** (`AGENTS.md`, rule 9): every model request is written to the request log whole:
exactly what was sent and what came back, on every attempt, including the ones that fail. The
key is replaced by its length, as everywhere. The tally holds figures only; the request log
holds the content.

**The key**: read by the configuration module only when a model request is to be made, so
commands that make none still run without one.

## Tests

Written first. A real HTTP server on a local port stands in for the provider's service.

`tests/requester/requester.test.ts`:
- a limit given with a request replaces the environment's for that request, and the next
  request without one uses the environment's again;
- each of the four can be given alone.

`tests/model/handler.test.ts`:
- the events of a completion arrive in order: request started, attempt started, tokens, request
  succeeded; a retried one shows the failed attempt and the scheduled retry before the tokens;
- the OpenAI package makes one call per attempt: with its service answering 503 twice, the
  local server receives exactly as many requests as the requester made attempts;
- a completion returns the text and names the provider and model that produced it;
- the request reaches the service with the chosen model's name in it;
- a 503 followed by a 200 returns the text after two attempts, under the provider's limits and
  not the helper's;
- when attempts run out, the failure carries each attempt;
- a response with no text in it is a failure, not an empty answer;
- every attempt is in the tally with its provider, model, duration and outcome;
- an attempt over the provider's slow limit, and one that fails, are each reported to the alerter; a fast
  success is reported and raises nothing;
- the request log holds what was sent and what came back for every attempt, and no key;
- with no candidates the handler fails before any request is made.

`tests/model/tally.test.ts`:
- figures for one provider and model count calls and failures, and give the median and the
  slowest duration;
- two models are counted apart;
- a new tally over the same folder sees the entries an earlier one wrote;
- entries older than the window are left out of the figures and left in the files;
- a model with no entries has figures of zero calls, not an error.

`tests/model/chooser.test.ts`:
- the installed chooser returns the one candidate; given none, it raises.

`tests/model/openai-provider.test.ts`:
- two requests with the same instructions and different inputs send byte-identical
  instructions, ahead of the input;
- the cache key is the same for two requests of one kind and differs between kinds;
- the cached-token count in a response reaches the tally's entry for that attempt;
- with the provider's caching switched off, a request carries no cache key and its tally entry
  holds no cached-token figure; switched on, it carries both;
- the handler takes the switch from the provider chosen for the request, not from its caller;
- its limits are its defaults when the environment sets none, and each variable replaces its
  own;
- its model list has one entry; the request it builds names that model and carries the
  instructions and the input; it reads the text out of a real response's shape.

## Rollout

1. The requester takes limits with a request.
2. The tally.
3. The provider interface, the OpenAI provider, the chooser.
4. The handler, handed the alerter from `plans/08-alerts.md`.
5. One real model request is made and its record read, before anything is built on it
   (`AGENTS.md`, rule 9).

## Open in this plan

- OPEN-12 is resolved: one limit covers a whole attempt (`plans/01-requester.md`).
- OPEN-13 is resolved: the text of an answer that breaks off part-way is on its attempt's line.
- OPEN-16: the failure for an answer with no text does not carry the attempts.

The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: Caching is a switch at the provider's level in the handler.
- 2026-12-23: OPEN-12: one time limit covers a whole attempt, a streamed answer included, and
  its default stays 20 seconds. No separate limits for the first text or for silence between
  pieces.
- 2026-12-23: A test never calls a live model. A call a test needs is recorded once and played
  back in test runs; recordings can be made again, and can be replayed by hand against live
  models, several times over several models, to test repeatability.
- 2026-12-23: Every call to a language model goes through the handler. This is an invariant of
  the tool, so that every call is logged and anything that goes wrong is fully visible.
- 2026-12-23: Every limit a provider hands the requester is optional, the time limits included;
  one that is not set falls back to the requester's value from the environment. This replaces
  the provider's own proposed defaults.
- 2026-12-23: Prompts are structured to support caching: what is fixed comes first and what
  varies comes last.
- 2026-12-23: OPEN-9: the provider calls through the `openai` package and the requester's
  retries wrap that call. The handler selects a provider, whose limits and call are handed to
  the requester, and the requester's machinery does the whole request.
- 2026-12-23: The handler passes the requester's stream of events to its caller: the request's
  status, then the model's reply as tokens.
- 2026-12-23: A provider's limits and its alert duration are set in that provider's module.
- 2026-12-23: The duration over which a model request raises an alert is an environment
  variable, 5 seconds by default.
- 2026-12-23: The limits for a model request (attempts, waits, time per attempt and in all)
  are environment variables, and the requester takes limits with a request, which replace the
  environment's for that request.
- 2026-12-23: Model requests go through a handler that wraps the requester and names the
  provider and the model.
- 2026-12-23: A provider is a module handed to the handler; each provider has its list of
  models. There is one provider and one model for now.
- 2026-12-23: Speed and failures are counted per provider and model in a logger of their own,
  which the handler can read, so that models or providers can later be rotated on those
  figures. Rotation is not switched on.

## Change log

- 2026-12-24: Checked on the owner's instruction to mark the plates that are built; this one keeps its draft mark, because it is built in part. Not built: the proposed command that replays recorded requests against live models and compares the answers is not built, and a model's answer with no text does not carry its attempts (OPEN-16). The providers, the chooser, the tally, the handler, embeddings and the linter's rule are built.
- 2026-12-24: A move with no change in behaviour, in the commit that adds this entry:
  `modelHandlerFor` moved from `src/cli/model-handler.ts` to
  `src/model/handler-from-settings.ts`, so the helper stand-in, which the smoke suite also
  starts, can put the handler together without importing the command line.
- 2026-12-23: In the commit that adds this entry: OPEN-13 resolved in the requester
  (`plans/01-requester.md`): the text of an answer that broke off is on its attempt's log line.
- 2026-12-23: The two entries below joined on one branch: `complete` and `embed` both hand over
  their finished call through the one private method, which uses the function of its own from
  the clean-code fixes and reads a failure's attempts with `attemptsCarriedBy`.
- 2026-12-23: Clean-code fixes, no change in behaviour. In `64c34da` the handler reports an ended
  attempt to the alerter and the tally in two methods, builds its candidates in one function, and
  hands over a finished call from a function of its own; a new test in
  `tests/model/handler.test.ts` holds that a request that ends before its first attempt hands over
  no call. In `0eb6592` the OpenAI provider takes its mark headers from the requester, and in
  `a4f54b1` the handler reads a failure's attempts with the requester's `attemptsCarriedBy`.
- 2026-12-23: Built, in the commit that adds this entry: `embed(texts, listeners)` hands its
  finished call, with the texts, to `listeners.onCallFinished` before it answers or raises, by the
  same private method as `complete`, so an embeddings request can be stored in the database as a
  completion is (OPEN-50). This closes the "Not built" of the entry that added `embed`. Tests in
  `tests/model/handler-embeddings.test.ts`.
- 2026-12-23: Built for resuming a run (`plans/11-checkpointer.md`). In ba39dfb, `callFor` says
  what a completion would send, without sending it. In d7b1b8d, `chosenModel` names the model a
  completion would go to now, and `keptTo` gives the same handler with its completions kept to a
  named model; embeddings are still chosen as before, and a model no provider offers any more is
  refused before anything is sent. The tests are in `tests/model/handler.test.ts`.
- 2026-12-23: The text now names the hot and record paths of the end-to-end tests as the one
  exception to a test never calling a live model, and says how recording and replay are built
  by them (`plans/16-end-to-end-tests.md`), replacing the earlier proposal of a provider that
  plays recordings. Built in the commit that adds this entry.
- 2026-12-23: Built, in the commit that adds this entry: the embedding request
  (`plans/15-smoke-and-evals.md`, Rollout stage 1). The provider gains its embedding models as a
  list of their own, the embeddings operation and the reading of vectors; the handler gains
  `embed(texts)`. Embedding attempts reach the request log whole (texts and vectors), the tally
  under their model, and the alerter. Not built: an embedding request does not hand its finished
  call to a caller to store, as `complete` does, so it reaches the request log but not the
  database. No live embedding call has been made.
- 2026-12-23: Caching built, in `b650d6e`, `7442dc8` and `6512378`. `OPENAI_PROMPT_CACHING` is
  read by `src/config/config.ts`, on unless `off`; the OpenAI provider holds it as its switch.
  A model request carries its kind; on, the provider sends the kind itself as
  `prompt_cache_key` (the "derived" key is the kind unchanged), and off it sends no key; the kind
  is never sent as a field of its own. The handler reads the switch from the chosen provider and,
  on, keeps each attempt's cached input tokens in its tally entry as `cachedInputTokens`; off,
  none. The tally's figures do not sum them yet. No database change: the stored response of each
  attempt already holds the whole usage block. The test that the switch is the chosen
  provider's is in `tests/model/handler.test.ts`, not the provider's test file, because only the
  handler can show it. The "to be confirmed" note above is replaced by what was confirmed.
- 2026-12-23: The commits of the three entries below, newest first: the caching switch was written
  into this plate in `7df169a` and is not built; the lint rule that holds the invariant was built in
  `6f05837`; the finished call handed to the caller was built in `dbb4ed7`. `742cfa6` moved the
  putting together of the handler into `src/cli/model-handler.ts`, which `test-model` and the helper
  mock share. The tests in `tests/model/` pass. Recording and replaying calls is not built.
- 2026-12-23: The provider's caching switch written into the data model and the tests. Not
  built.
- 2026-12-23: The invariant's check built, as proposed, in the commit that adds this entry: the
  linter's `noRestrictedImports` rule in `biome.json` refuses, everywhere but
  `src/model/providers/`, `openai` and the other packages that talk to a model service (the
  Anthropic, Google, Mistral, Cohere and Ollama packages, and LangChain's chat models for them),
  so `npm run check` fails at its first step. `tests/model/model-boundary.test.ts` proves the rule
  bites: it lints probe files in a scratch copy with the project's settings, and fails if the rule
  or its exception for the providers' folder is removed. The test is the proof of the lint rule,
  not a second scan of the code.
- 2026-12-23: Built, in the commit that adds this entry: `complete(request, listeners)` takes the
  event listener and a second one, told of the finished call (exactly what was sent, every
  attempt) before the completion answers or fails, so the database can store it whole
  (`plans/09-database.md`). The provider describes what it sends exactly: the body the package
  sends and the two marks as headers. Each attempt's record carries its marks and the times it
  was sent and answered, to the millisecond.
- 2026-12-23: OPEN-12 resolved; nothing changes in the code.
- 2026-12-23: Built (`e41042d`): an answer the service ends incomplete fails with the service's reason in
  the message and in the alert (OPEN-20 resolved). A caller's listener that throws no longer costs the
  tally entry or the alert. The tests for both are in `tests/model/handler.test.ts` and pass.
- 2026-12-23: Built (`2535d9e`): an answer the service reports as failed is retried and one it ends
  incomplete is not, and both keep the service's reason and response (the message shown is OPEN-20).
  The caller is given each event before the alerter and the tally. The tally passes over lines it
  cannot read, and one that cannot be written says so once and does not stop the request. The tests for
  these, and those added in `cdcd462` for an attempt with no answer, exist in `tests/model/` and pass.
- 2026-12-23: The recorded-call invariant written down; recording and replay are not built.
  No test calls a live model today: provider tests use a local server speaking the service's
  wire format, captured once from a real call.
- 2026-12-23: The invariant recorded. The lint rule and test that hold it are not built.
- 2026-12-23: The optional limits were built in `123d172`. The listed tests exist and pass, except
  those for caching: identical instructions across two requests, the cache key and the cached tokens.
  The handler is handed the requester, which holds the logger, where the edge contract says the
  logger. Departures from what this plate says of the record are logged as OPEN-13 and OPEN-16.
- 2026-12-23: Provider limits made optional, falling back to the requester's; built with its tests.
- 2026-12-23: Caching added to the data model and the tests. Built so far: instructions are sent
  ahead of the input. Not built: the cache key, and cached tokens in the tally.
- 2026-12-23: Built (`99b197b`, `60f0baa`). The one model is `gpt-5.5`, chosen by the agent from the 95 the key reaches *(proposed)*. The request's marks go to OpenAI as headers, because the package sends no idempotency key of its own for this client. `OPENAI_BASE_URL` added so tests and proxies can name where the API is.
- 2026-12-23: OPEN-9 resolved and the event stream added to the edge contracts.
- 2026-12-23: Plate written.
