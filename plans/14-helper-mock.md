# 14 — Helper mock (DRAFT)

[← Index](00-index.md) · [06 Helper stub](06-helper-stub.md) · [07 Agentic request handler](07-agentic-request-handler.md) · [10 Agent](10-agent.md) · [01 Requester](01-requester.md) · [Open questions](90-open-questions.md)

## Goal

A mock of the go-to-market helper endpoint that behaves as the real one was built to behave,
reverse engineered from the brief (`docs/challenge-brief.md`) and from what the real endpoint
was seen to do on 2026-12-23 (`docs/helper-endpoint-outage.md`).

The real endpoint is a small web service that asks a language model about the company and
returns the model's answer as hints. It has answered 503 to every valid request since the model
it asks for was retired. The challenge's author was told, and answered that the build should
continue and the outage be noted in the final list of assumptions. So the part of the brief
judged hardest, tailoring the email from the hints and treating low and high confidence
differently, has to be shown working against something that produces real hints for any
company a person types.

The helper stub (`plans/06-helper-stub.md`) cannot do that: it has no model, knows three
company names from a table, and answers every other name the same way. The mock asks a model,
through this tool's own provider module, so any company gets hints of its own and a confidence
that depends on what the model knows of it.

The stub stays. It answers the same every time, so it is what the tests use. The mock is for a
person running the tool.

### What the real endpoint was seen to do

Every line is from `docs/helper-endpoint-outage.md`, where the runs are kept whole.

| Behaviour | Status |
|---|---|
| Only `POST /company-analysis` is served. Any other method or path gets `404 Not Found`. | VERIFIED |
| The body is checked before anything else. A body that is not JSON gets 400 "Malformed JSON in request body". `{}` gets 400 with a validation error. A `name` that is not a string gets 400 "Expected string, received number". An empty `name` gets 400 "Field \"name\" is required and cannot be empty". | VERIFIED |
| A body with `description` and no `name` passes the check. | VERIFIED |
| 2 of 33 valid requests were answered 503 "API service temporarily unavailable" in under 0.2 seconds, with no sign of a model call. | VERIFIED |
| The other 31 were answered 503 with the message "LLM API request failed:" followed by Anthropic's own error for a retired model. | VERIFIED |
| 8 of the 33 answers took between 5.7 and 14.9 seconds. The rest took under 0.4 seconds. The slow ones carried the same model error as the fast ones. | VERIFIED |
| The service refuses some requests by chance before it does any work. | INFERRED, from the fast 503 that names no model |
| The service holds some answers back on purpose. A model that no longer exists is refused in well under a second, so a 14.9 second answer carrying that refusal was not waiting on the model. | INFERRED |
| The service asks its model for the seven fields and checks the answer against a schema before returning it. The wording of the 400 errors is that of a schema library. | INFERRED |
| What a successful answer looks like beyond the one example in the brief. | Not seen: no request has succeeded |

## Flow

```mermaid
flowchart TD
  Q[a request arrives at the mock] --> M{POST /company-analysis?}
  M -- no --> N[404, as the real endpoint]
  M -- yes --> B{body is JSON with a usable name or description?}
  B -- no --> C[400, with the real endpoint's wording]
  B -- yes --> R{chance: refuse without working?}
  R -- yes --> U1[503 at once: API service temporarily unavailable. No model is asked.]
  R -- no --> D[chance: draw how long this answer is held, none for most]
  D --> A[the company analysis graph runs: one step asks the model, through the handler]
  A -- "the model fails after the requester's retries" --> U2[503: LLM API request failed, with the failure's text]
  A -- "the model's answer is not the seven fields" --> U3[503: the answer did not fit, and what did not fit]
  A -- "answered and fits" --> W[wait until the drawn time has passed since the request arrived]
  U2 --> W
  U3 --> W
  W --> S[send the answer: 200 with the hints, or the 503]
  W -- "the asker has gone, or the mock is closing" --> X[the wait ends and nothing is sent]
```

Every model call the mock makes is in the request log whole, with what was sent and what came
back on every attempt, as any model call is (`plans/07-agentic-request-handler.md`).

## Data model

**The hints.** The seven fields of the brief's example. The brief shows one value of most
fields and names a few more in its prose; the rest of each set is extrapolated *(proposed)*.

| Field | Values the brief shows or names | Values added *(proposed)* |
|---|---|---|
| `vertical` | `igaming` | `other`, `unknown` |
| `companyType` | `operator` in the example; "B2B platform", "affiliate" and "payments supplier" in the prose; "risk, data, compliance" in the list of who the emails go to | spelled `b2b_platform`, `affiliate`, `payments`, `risk`, `data`, `compliance`; and `unknown` |
| `operatingRegions` | `["US"]` | a list of two-letter country codes; empty when not known |
| `supportMotion` | `high_volume` in the example; "mixed motion" in the title of the second example | spelled `mixed`; and `low_volume`, `unknown` |
| `isCryptoRelated` | `false` | `true` |
| `kycAmlIntensity` | `high` | `low`, `medium`, `unknown` |
| `confidence` | a number from 0 to 1 | |

The added values are this tool's guess at a service whose successful answer nobody here has
seen. Whatever reads the hints (`plans/10-agent.md`, the `background` segment) must not depend
on the real endpoint using these spellings: a value it does not know is passed to the email's
model as it stands or left out, and never fails the run *(proposed)*.

**Confidence.** The brief says it "reflects how much the endpoint knows about the company".
The mock's model is asked for exactly that: how much it knows of this particular company, as
against what it read out of the name. A company it recognizes gets a high number, an invented
name a low one. Measured on 2026-12-23 with the prompt below: DraftKings 0.95, Oddschecker
0.86, Big Bet Sports 0.2 and 0.25, ApexPay Gaming 0.25 and 0.35, Halvorsen Group 0.02.

**Chance.** Three things are drawn at random for each valid request, from a source of random
numbers handed to the mock, so a test supplies its own and gets the same result every time:

| Drawn | Default *(proposed)* | Where the figure comes from |
|---|---|---|
| Whether the request is refused at once with a 503 | 6 in 100 | 2 of 33 on the real endpoint |
| Whether the answer is held back | 24 in 100 | 8 of 33 on the real endpoint |
| For how long a held answer is held | evenly between 5.7 and 14.9 seconds | the shortest and longest of those 8 |

The time drawn is measured from the request's arrival and is a floor, not an addition: an
answer is sent once both the model has answered and the drawn time has passed. Adding the
delay on top of the model's own time would push many answers past the requester's limit of 20
seconds for one attempt (`plans/01-requester.md`), which the real endpoint was never seen to
do.

The mock keeps nothing between requests. Two requests for the same company are two model
calls and may get two different answers.

## The prompt

*(proposed)* The fixed instructions the model is given on every call. When built, this text is
the file `src/agent/prompts/company-analysis.md`, beside the email's prompts
(`plans/10-agent.md`), and this section points to it.

~~~markdown
You analyse companies for a sales team. The team sells customer support automation, mainly to companies in online gambling and sports betting and to the businesses that supply them.

You are given what is known about one company: its name, a description of it, or both. Report the seven facts below about that company, from what you are given and from anything you already know about that particular company. A program reads your answer, not a person.

## The facts

`vertical`: the market the company works in.

- `igaming`: online casino, sports betting, fantasy sports and similar real-money play, and the businesses whose main customers are those companies.
- `other`: any other market.
- `unknown`: you cannot tell.

`companyType`: the company's place in that market.

- `operator`: it takes deposits and bets from players itself.
- `b2b_platform`: it sells the software or games that operators run on.
- `affiliate`: it sends players to operators and is paid for doing so.
- `payments`: it moves money for operators or their players.
- `risk`: it sells fraud or risk screening.
- `data`: it sells odds, statistics or other feeds.
- `compliance`: it sells identity checking, licensing or regulatory services.
- `unknown`: you cannot tell.

`operatingRegions`: the countries where the company does business, as a list of two-letter ISO country codes. An empty list when you cannot tell.

`supportMotion`: who ends up contacting the company's support, and in what numbers. Count everyone who uses what the company makes, which for a supplier can include its customers' own players when they deal with its product directly.

- `high_volume`: large numbers of individual end customers, asking a small range of questions again and again.
- `low_volume`: a small number of business customers, each with its own questions.
- `mixed`: both of those at once.
- `unknown`: you cannot tell.

`isCryptoRelated`: `true` when cryptocurrency is part of what the company takes, pays out or sells. `false` when it is not, and when you cannot tell.

`kycAmlIntensity`: how much identity checking and anti-money-laundering work the company's own business carries: `low`, `medium` or `high`. `unknown` when you cannot tell.

`confidence`: a number from 0 to 1 that says how much is known about this particular company. It measures knowledge of the company, not how sure you are of a guess. It is high when the facts above rest on what you know of this company or on what its description states outright. It is low when you do not recognize the company and the facts are read out of its name alone. It is near 0 when you do not recognize the company and what you were given says little about its trade.

## Rules

Report what the name or description supports. Do not invent a history, a product or a location for a company you do not recognize: use `unknown`, or an empty list, and let `confidence` say how little is known.

Answer with one JSON object that has exactly these seven fields, with the names and values given above, and nothing before or after it.
~~~

The input is what the request carried, one item to a line: `Company name: <name>`, and
`Company description: <description>` when the body had one.

The prompt holds no example answer and no company's name (`AGENTS.md`, rule 9).

### The review of this prompt

Done on 2026-12-23 by the `prompt-review` skill's procedure, on real calls. Nine calls were
sent one at a time to `gpt-5.5` through the command line's `test-model`, each read before the
next. Each request is in the log as it was sent, instructions and input whole, with the whole
response. The log is `logs/2026-12-23.log` in the worktree `.worktrees/helper-mock`; `logs/` is
not in git.

**First draft, five calls.** The first draft differed from the text above in two definitions.

| Input | The model's answer |
|---|---|
| name: Big Bet Sports | `igaming`, `operator`, no regions, `high_volume`, not crypto, KYC `high`, confidence 0.25 |
| name: DraftKings | `igaming`, `operator`, `US` and `CA`, `high_volume`, not crypto, KYC `high`, confidence 0.95 |
| name: Halvorsen Group | every field `unknown`, confidence 0.02 |
| name: ApexPay Gaming | `igaming`, `payments`, no regions, `low_volume`, not crypto, KYC `high`, confidence 0.25 |
| description only: a payments provider for iGaming operators with card, ACH and crypto | `igaming`, `payments`, `US`, `low_volume`, crypto, KYC `high`, confidence 0.55 |

Read as the model, from the prompt alone: classify one company into seven fields and answer in
JSON. That is the behaviour wanted. Two places where the prompt and the wanted behaviour
pulled apart:

1. **Support motion for a supplier.** The brief's second example calls a payments provider
   "mixed motion", because both operators and players contact it. The first draft defined
   `low_volume` as "a small number of business customers", and nothing said a supplier's
   support may also hear from its customers' players. The model followed the definition and
   answered `low_volume` both times. Changed: the field's opening now says to count everyone
   who uses what the company makes.
2. **Confidence when a description is given.** The first draft said confidence is low when the
   facts come from "its name or description". Given a description that stated most of the
   facts, the model answered 0.55, against that sentence. The model's reading is the better
   one: what the endpoint was told about a company is something it knows. Changed: confidence
   is high when the facts rest on knowledge of the company or on what its description states
   outright, and low when they are read out of the name alone.

**The text above, four calls.**

| Input | The model's answer |
|---|---|
| name: ApexPay Gaming | `igaming`, `payments`, no regions, support motion `unknown`, not crypto, KYC `high`, confidence 0.35 |
| name: Big Bet Sports | `igaming`, type `unknown`, no regions, support motion `unknown`, not crypto, KYC `unknown`, confidence 0.2 |
| name: Riverline Sportsbook, with the description from the brief's first example | `igaming`, `operator`, no regions, `high_volume`, not crypto, KYC `high`, confidence 0.9 |
| name: Oddschecker | `igaming`, `affiliate`, `GB`, `IE` and `US`, `high_volume`, not crypto, KYC `low`, confidence 0.86 |

What these show, and what they do not:

- The payments provider is no longer called `low_volume`. From its name alone the model now
  says `unknown`, not `mixed`. Whether it says `mixed` when told that operators and players
  both write in was not run.
- **The same name does not get the same answer twice.** Big Bet Sports was an `operator` with
  `high_volume` support on one call and `unknown` on both on another, with confidence 0.25 and
  0.2. For a name the model does not recognize, the fields vary from call to call. The low
  confidence is what tells the email's side not to lean on them.
- **An invented company gets low confidence, whatever its name suggests.** The brief's own
  example companies are invented, so against the mock they are low-confidence cases. A
  high-confidence case needs a real company's name. The tool sends only the name, as the brief
  says to, so the description never reaches the mock from the tool.
- `isCryptoRelated` cannot say "not known": the brief makes it true or false. The prompt has
  the model answer `false` and lower the confidence.
- The model took between 2.5 and 8.5 seconds a call. The real endpoint's quick answers took
  under 0.4 seconds, but those were all failures. So against the mock no answer is quick.

Nine calls is a reading, not a measurement. No claim is made that the prompt is good; the
calls are there to be read.

## Edge contracts

**The mock's face is the stub's.** It is served by the same local server as the helper stub
(`src/helper-stub/helper-stub.ts`): the same path, the same 404 and 400 answers, `x-request-id`
echoed, an address on `127.0.0.1` with a free port. It is chosen as one more scenario of the
existing flag *(spelling proposed)*: `--helper-stub modelled`, as in
`npm run cli -- --helper-stub modelled test-endpoint`. The flag given bare still means
`as-specified`.

Two things the stub's server does not do today and the mock needs: an answer that is worked
out over time and not known at once, and a body that is accepted with a `description` and no
`name`, as the real endpoint accepts it.

**The mock** (`src/helper-mock/` *(proposed)*): takes the name and description from a checked
request, the source of random numbers, and the company analysis; gives back a status, a body
and how long to hold the answer. It decides the refusal and the delay, and turns a failed
analysis into the 503 body. It imports nothing from LangChain and no provider.

**The company analysis** (`src/agent/company-analysis.ts` *(proposed)*): an agent definition
in the agent package, built as `plans/10-agent.md` builds the hello graph. One LangGraph graph
with one step, `analyse`, which sends the prompt above and the company's details to the model
and returns the hints. LangGraph and LangChain are imported only inside `src/agent/`.

**The model call** goes through the agentic request handler by way of the agent package's own
chat model, as every model call does (`plans/07-agentic-request-handler.md`,
`plans/10-agent.md`). The handler's provider, chooser, limits, retries, tally, alerts and log
all apply. The mock adds no provider and no model list of its own. *(Departure, 2026-12-23: as
built, an analysis is not recorded in the database. Each model call is in the request log,
whole, as every call is. Recording each analysis as a run would mean bringing the tool's own
Postgres up for the whole time the stand-in serves, beside any command that opens it too; that
was judged too heavy for a stand-in to test against. The text this replaces said: each analysis
is a run with its own key and is recorded as any graph's run is, under a step name of its own.)*

**Holding the answer to the shape.** The prompt asks for one JSON object, and the answer is
parsed and checked against a schema of the seven fields in code before it is returned. An
answer that does not fit is a failed analysis. The provider is not changed.

**The 503 bodies**, in the real endpoint's shape:

- refused by chance: `error` "Failed to analyze company go-to-market hints", `message` "API
  service temporarily unavailable";
- the model failed: the same `error`, and `message` "LLM API request failed: " followed by
  the failure's text, with secrets hidden as they are in the log (`plans/03-request-log.md`);
- the answer did not fit *(proposed; the real endpoint's answer in this case is not known)*:
  the same `error`, and a `message` that says the model's answer was not valid hints and names
  what did not fit.

**The key.** The mock needs `OPENAI_API_KEY`, which the stub's other scenarios do not. Without
it the program stops before it starts the server, with exit code 2, naming the variable, as
`test-model` does.

**The program** (`src/cli.ts`) puts the mock together when the flag names it: the handler from
its parts, the company analysis from the handler, the mock from the analysis, and the server
from the mock.

## Tests

Written first. No test calls a live model (`plans/07-agentic-request-handler.md`): the model is
a local server speaking the provider's wire format (`tests/support/openai-stream.ts`), and
chance is a supplied source of numbers.

- `tests/agent/company-analysis.test.ts`:
  - a model that answers the seven fields gives those hints back, each field as answered;
  - the model is asked exactly once per analysis;
  - the instructions sent are the same bytes for two different companies, and no company's
    name is in them;
  - the input holds the name, and holds the description only when one was given;
  - a model that answers text that is not JSON, JSON missing a field, a value outside a
    field's set, and a confidence outside 0 to 1, each fail the analysis, and the failure
    names what did not fit;
  - a model that fails after the requester's retries fails the analysis, and the failure
    carries the attempts;
  - the call is in the request log, the tally and before the alerter, which shows it went
    through the handler.
- `tests/helper-mock/helper-mock.test.ts`:
  - a source that says "refuse" gives the 503 with "API service temporarily unavailable", and
    the model's server received nothing;
  - a source that says neither gives 200 with the model's hints and no hold;
  - a source that says "hold" gives an answer no sooner than the drawn time after arrival,
    and, when the model took longer than the drawn time, no later than the model's answer;
  - a failed analysis gives the 503 whose message begins "LLM API request failed:", and the
    key's value is not in it;
  - an answer that did not fit gives the 503 that says so;
  - a held answer whose asker has gone ends its wait, and the program can end at once.
- `tests/helper-stub/helper-stub.test.ts`, added: under the mock's scenario a body with a
  `description` and no `name` is accepted; a body with neither gets 400; the 404 and the other
  400 cases hold as for every scenario.
- `tests/cli/helper-stub-flag.test.ts`, added: `--helper-stub modelled test-endpoint` prints a
  200 with the hints the local model server gave, and says the stand-in answered; with no key
  set it stops with exit code 2 and names `OPENAI_API_KEY`; the usage text lists the scenario.

## Rollout

1. The agent package from `plans/10-agent.md` is on the branch (the hello graph and the chat
   model that hands calls to the handler). The mock is built on it and not before it.
2. The company analysis and its tests.
3. The mock and its tests; the stub's server takes an answer worked out over time and a body
   with a description.
4. The scenario on the flag. Check: `npm run cli -- --helper-stub modelled test-endpoint`, run
   for a real company and an invented one, shows hints with a high and a low confidence; run
   several times, shows a refusal the requester retries and a held answer; the log holds every
   model call whole.
5. One email is drawn through the whole tool against the mock for each side of the confidence
   line, and the record of each run is read (`AGENTS.md`, rule 9).
6. `README.md` gains the scenario, what it costs (one model call per helper request), and, in
   its list of assumptions, the outage and that the hints shown came from this mock.
   `docs/architecture/helper-mock.md` is written and `docs/architecture/helper-stub.md`
   updated. When the real endpoint fails and the flag was not given, the run says so and names
   the flag.

## Open in this plan

Nothing logged. The items marked *(proposed)* are built as written, under the ruling that a
working mock is enough.

## Decided

- 2026-12-23: The mock sends real model calls, and a flag given when the program starts
  controls whether the mock answers. Without the flag the tool calls the real endpoint. This
  answers OPEN-38.
- 2026-12-23: The mock is a stand-in to test against while the real endpoint is broken. It is
  built as this plate specifies, on the stub that exists, and a working mock is enough: its
  details are not laboured. So the model's answer is held to the seven fields by the prompt
  and a check in code, and the provider is left as it is. This answers OPEN-37.
- 2026-12-23: The helper endpoint is reverse engineered from the brief and from its observed
  behaviour, and a module mocks that behaviour. A stub already exists (`plans/06-helper-stub.md`)
  and stays.
- 2026-12-23: The mock asks a model through the existing provider module, and its model step
  is an agent definition in the agent package, built on LangGraph and LangChain as
  `plans/10-agent.md` specifies.
- 2026-12-23: The mock sometimes asks the model and sometimes answers 503 without asking, and
  its response time varies. All three are drawn at random.
- 2026-12-23: The mock's prompt is extrapolated from the answers the brief shows, and is put
  through the prompt review.
- 2026-12-23: The challenge's author asked that the build continue while the endpoint is down
  and that the outage be noted in the final list of assumptions.

## Change log

- 2026-12-23: The feature carried onto the current line of history as one commit, and this
  plate renumbered from 13 to 14, with its two questions renumbered to OPEN-37 and OPEN-38. The
  commits the entries below once cited are not on this line, so their ids are dropped. One
  change in the carrying: the line already had `withSecretValuesRemoved` in
  `src/logger/secrets.ts`, which the request log uses to replace the key's value, so the mock's
  503 bodies use it too and the mock's own copy of that function is gone. As in the log, a
  value shorter than eight characters is not searched for.
- 2026-12-23: The prompt's text in this plate gained three blank lines, each between a field's
  opening line and its list, to match `src/agent/prompts/company-analysis.md`. The project's
  formatter requires them in that file. The nine calls of the review were sent without them;
  no word changed.
- 2026-12-23: Docs for what was built: `README.md` (the scenario, its cost, the two hold
  settings), `.env.example`, `docs/architecture/helper-mock.md` (new), and the architecture
  index, `helper-stub.md`, `cli.md`, `agent.md`, `config.md`, `logger.md` and `model.md`;
  `plans/06-helper-stub.md` gained the scenario. Not done of the rollout: step 5 (one email
  through the whole tool; no command writes an email yet), and from step 6 the README's list of
  assumptions (the README has none yet) and the line naming the flag when the real endpoint
  fails.
- 2026-12-23: Departures from this plate, as built. (1) An analysis is not recorded in the
  database; its calls are in the request log only (see Edge contracts). (2) Two settings were
  added, `HELPER_MOCK_SHORTEST_HOLD_MS` and `HELPER_MOCK_LONGEST_HOLD_MS`, which replace the
  hold's ends, so the program's own tests can run the mock with its chance real and its holds
  short. (3) The server answers 500 with the error's text when a responder fails in a way the
  mock does not map; the mock maps every failure of the analysis, so this is not expected.
  (4) The 503 for a failed model call carries the requester's failure and the provider's last
  answer, with secret fields hidden and every appearance of the key's value replaced by its
  length; the 503 for an answer that did not fit says "The model's answer was not valid hints:"
  and what did not fit, in `zod`'s words.
- 2026-12-23: The scenario on the flag built: `--helper-stub modelled` puts the
  handler, the analysis, the mock and the server together in `src/cli/helper-stand-in.ts`; the
  handler's composition is shared with `test-model` in `src/cli/model-handler.ts`. Without
  `OPENAI_API_KEY` the program stops with exit code 2 before the server starts. Driven once
  for a real company (DraftKings, confidence 0.98) and once for an invented name (confidence
  0.02), against the real model.
- 2026-12-23: The mock built in `src/helper-mock/helper-mock.ts`: refusal 0.06,
  hold 0.24 drawn evenly from 5.7 to 14.9 seconds as a floor from arrival, the 503 bodies. The
  stub's server takes an answer worked out over time and, for the mock, a body with a
  description and no name. A held answer's wait ends when its asker goes, proven by a test that
  runs the mock as a program of its own and times its end
  (`tests/support/held-answer-abandoned.ts`).
- 2026-12-23: The company analysis built: `src/agent/company-analysis.ts`, one
  step `analyse`, the prompt above in `src/agent/prompts/company-analysis.md` byte for byte,
  copied into `dist/` by `scripts/copy-prompts.js` at build time, and the answer checked against
  a `zod` schema of the seven fields in `src/agent/company-hints.ts`.
- 2026-12-23: OPEN-37 and OPEN-38 resolved; the edge contracts and the rollout changed to
  match. The build starts on top of the agent package.
- 2026-12-23: Plate written. The prompt drafted, revised once after its review on five real
  calls, and read again on four. OPEN-37 and OPEN-38 logged. No code is built.
