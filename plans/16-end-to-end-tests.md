# 16 — End-to-end tests (DRAFT)

[← Index](00-index.md) · [02 Command line](02-command-line.md) · [06 Helper stub](06-helper-stub.md) · [07 Agentic request handler](07-agentic-request-handler.md) · [10 Agent](10-agent.md) · [11 Checkpointer](11-checkpointer.md) · [12 Guards](12-guards.md) · [15 Smoke and evaluation suite](15-smoke-and-evals.md) · [Open questions](90-open-questions.md)

## Goal

A test module that runs the program the way a person runs it, start to finish: the command that
writes an email (`write-email`, `plans/02-command-line.md`), as its own process, given a
business's name and the other inputs the command needs, through the real email graph
(`plans/10-agent.md`), the real guards (`plans/12-guards.md`), the real Postgres and the real
checkpointer (`plans/09-database.md`, `plans/11-checkpointer.md`). Nothing inside the program is
replaced. Only what lies outside it, the model provider (completions and embeddings), is either
the real service or a replay of it.

The module has three paths, named by the owner:

- **Hot**: the tests run against the real models, over the network, with the real key. They are
  designed to be run by a person, outside continuous integration (CI).
- **Cold**: the same tests run against **recordings** of the models: files in the repository
  holding, for each case, every request the program sent to the model provider and the answer
  the provider gave, byte for byte as it arrived. A local server plays the answers back. Cold
  needs no key and no network, and pins the harness's behaviour in CI. "The harness" here is
  everything of ours around the model: the command, the graph, the guards, the database, the
  checkpointer and what is printed.
- **Record**: a hot run that also writes what passed between the program and the provider into
  the recordings, replacing the cold path's files for the cases it ran.

**What each path proves, and what it cannot** *(proposed)*:

| Path | Proves | Cannot prove |
|---|---|---|
| Cold | Given the words a real model once wrote to the program's real prompt, the program prints the same email, the same statuses and the same exit code, stores the same run, and resumes without calling anything. Any change to our code that alters any of that fails CI. The answers it parses are real ones, not written by hand. | That today's model still answers well, or that the provider still answers in that shape today. A recording fixes the words, so it says nothing about quality. |
| Hot | The whole chain works today, with today's models and today's service, and every email meets what must hold for every email (Tests, below). | Exact words, statuses or draft counts, which vary run to run. It is not repeatable, costs money and needs the network, so it cannot gate CI. |
| Record | Nothing of its own: it is a hot run, held to the hot checks, whose exchanges become the cold path's recordings. | — |

**How this differs from what exists.**

- `tests/cli/write-email.test.ts` (planned in `plans/02-command-line.md`) drives the same command
  against local servers whose answers are written by hand in the test. It owns the failure
  paths and the timings: the model failing after its retries, a condition raising, a slow
  helper, every draft rejected, a database that does not answer. This module does not repeat
  them. It owns what hand-written answers cannot show: the program's behaviour on the real
  prompt with a real model's real answer.
- The smoke and evaluation suite (`plans/15-smoke-and-evals.md`) runs the email graph directly,
  not the command, many times per case, scores each email with embeddings, and reports drift
  against a baseline. It judges quality and never fails anything. This module runs the command
  once per case, judges nothing about quality beyond the rules every email must meet, computes
  no score and keeps no baseline. Neither repeats the other: the suite never checks standard
  output, standard error, exit codes or resuming, and this module never compares emails with the
  brief's samples.

**How it stands with `plans/07-agentic-request-handler.md`.** Every model call still goes
through the handler: nothing here calls a model except the program itself. That plate's decision
that a test never calls a live model holds for every test that `npm test` and CI run, cold
included. The hot path is the owner's deliberate exception, run by hand. The plate's text does
not yet say so (OPEN-40).

## Flow

```mermaid
flowchart TD
  S[a person or CI runs the end-to-end tests] --> M{E2E_MODE}
  M -- "unset or cold" --> C0[cold]
  M -- "hot or record" --> CI{running in CI?}
  M -- "anything else" --> MX[refuse before any test: name the setting and its three values; fail]
  CI -- yes --> CIX[refuse before any test: hot and record never run in CI; fail]
  CI -- no --> K{OPENAI_API_KEY given?}
  K -- no --> KX[refuse before any test: name the variable; fail]
  K -- yes --> H0{hot or record}

  C0 --> RF{the case's recording file exists?}
  RF -- no --> RFX[the case fails: no recording; says to run the record command for it]
  RF -- yes --> RS[replay server on 127.0.0.1 serves the file; the program is given its address and a key that is not a key]
  RS --> RUN

  H0 -- hot --> HD[the program is given the real key and no address, so it calls the real provider]
  H0 -- record --> RP[recording server on 127.0.0.1 forwards to the real provider and keeps each exchange]
  HD --> RUN
  RP --> RUN

  RUN[the command runs as its own process: options, helper stand-in, test database] --> Q{every request it sent matched?}
  Q -- "cold: a request matched no recording" --> ST[the server answers 404, which is not retried; the program exits 1; the test fails naming the request, the nearest recording, where they first differ, and the record command to run]
  Q -- "cold: every request matched" --> CA[cold checks: standard output, standard error, exit code, the stored run, all equal to the recording's outcome]
  Q -- "hot or record" --> HA[hot checks: what must hold for every email]
  CA -- "one differs" --> CF[the test fails, showing the expected and the actual]
  CA -- "all hold" --> CR[resume the finished run: the replay server receives no request]
  CR -- "a request arrived" --> CRX[the test fails: a finished run called a service]
  HA -- "one fails" --> HF[the test fails, showing the email and the run's key; record writes nothing for this case]
  HA -- "all hold" --> W{record?}
  W -- no --> DONE[pass]
  W -- yes --> SC{any secret value in what would be written?}
  SC -- yes --> SCX[write nothing; the test fails naming the setting whose value was found, never the value]
  SC -- no --> WR[write the case's file to a temporary path, then move it into place; a person reads the change and commits it]
  CR -- "none arrived" --> DONE
  WR --> DONE
```

## Data model

**A recording** *(proposed)*: one file per case, `tests/e2e/recordings/<case>.json`, committed to
the repository. It holds:

- `case`: the case's name; `recordedAt`: when; `commit`: the commit the program was built from;
- `exchanges`: every request the program sent to the model provider during the case, in the
  order sent, each with:
  - `request`: the method, the path (below the provider's address), and the body as parsed JSON.
    No header is kept: the headers either carry the key, carry marks that differ on every run
    (`Idempotency-Key`, `X-Request-Id`, `src/model/providers/openai.ts`), or describe the
    machine that sent them (the `openai` package's own headers);
  - `response`: the status, the `Content-Type`, and the body. A streamed answer's body is kept as
    the list of its events, each with its name and its data as parsed JSON, in the order they
    arrived, so a change to a recording reads as a diff a person can follow. Any other body is
    kept as parsed JSON;
- `outcome`: what the record run produced, which the cold path must reproduce: standard output
  exactly; the exit code; the lines of standard error, with the parts that differ on every run
  put as named placeholders (the run's key, the log's path, durations and times); and the
  stored run as read back from the database, with the same placeholders.

Which exchanges are recorded: the completions the email graph asks for (each draft, the
rewrite after a rejection among them) and the embeddings request of the alignment score
(`plans/12-guards.md`). The helper is not recorded while OPEN-39 stands as recommended: its
answer comes from the program's own stand-in (`plans/06-helper-stub.md`) on every path, so it is
the same on all three. Should the owner choose the real helper, its exchange is recorded the same
way, under its own path.

Why the recordings are taken at the wire and not from the request log (`plans/03-request-log.md`):
the log holds what the program made of each answer, its streamed pieces only at `trace`, and not
the text of an answer that broke off (OPEN-13). Replay must serve what the service sent.

A recording is never edited by hand. It changes only by a record run, and the change is read and
committed by a person.

**The cases** *(proposed)*. Each gives the command its four inputs as options, so nothing is
asked at the terminal, and the helper stand-in's scenario by the program's own flag,
`--helper-stub` (`src/cli/stub-flag.ts`). Each is why it exists:

| Case | Inputs | Helper | Why |
|---|---|---|---|
| `riverline-direct` | Jane Doe, Riverline Sportsbook, the brief's description, direct | `high-confidence` | the brief's first example, the path with every hint |
| `apexpay-warm` | Jane Doe, ApexPay Gaming, the brief's description, warm | `low-confidence` | the other tone, and the treatment with the fewest hints |
| `helper-down` | as `riverline-direct` | `always-unavailable`, its retries shortened by the helper's limit settings | the email is written from the description alone (row C15) |
| `rewrite-after-rejection` | as `riverline-direct` | `high-confidence` | the rewrite on the real prompt: a first run against a local server that sends a draft breaking two rules and then fails stops part-way with that draft rejected and saved; the case resumes it by its key, so the call that goes to the model is the rewrite |
| every finished case, resumed | `--resume` with the case's key | — | a finished run prints its saved email and calls nothing (cold only) |

The first run of `rewrite-after-rejection` uses a hand-written server on every path, since a real
model cannot be made to break a rule on demand. Only its second run is hot, recorded or replayed.

## Edge contracts

**Choosing the path** *(proposed)*. One setting, `E2E_MODE`: `cold` (also when unset), `hot` or
`record`. Three scripts wrap it, so no one types it:

```
npm run test:e2e                    # cold: no key, no network
npm run test:e2e:hot                # hot: needs OPENAI_API_KEY and the network
npm run test:e2e:record [-- -t <case>]   # record: as hot; rewrites the files of the cases run
```

The key for hot and record is read from the developer's environment or `.env` by the test, and
handed to the program explicitly; the program never inherits the developer's settings
(`tests/support/run-cli.ts`). The end-to-end runs live in `tests/e2e/*.e2e.test.ts`, which
`npm test` does not collect; a configuration of their own, `vitest.e2e.config.ts`, collects only
them, with the same Postgres set-up (`tests/support/database-cluster.ts`). The unit tests of the
module's own support code live in `tests/e2e/*.test.ts` and run with `npm test`.

**What stops hot and record from running in CI**, four things, each enough alone:

1. the mode check refuses `hot` and `record` when the `CI` setting is present, which GitHub's
   runners set on every job;
2. CI runs `npm run test:e2e`, which sets no mode, so it is cold;
3. the workflow holds no secret, so a hot run there would be refused for want of a key;
4. cold hands the program a key that is not a key and points it at the replay server, and the
   test helper's default for an address no test named is a port nothing answers on
   (`tests/support/run-cli.ts`), so a request that slipped past the replay server would reach
   nothing and could not authenticate if it did.

**Replay** *(proposed)*. A local HTTP server on `127.0.0.1` and a free port, built on
`tests/support/local-server.ts`, speaking the provider's real wire shape. The program reaches it
through its existing setting `OPENAI_BASE_URL` (`src/config/config.ts`, read as
`src/cli/test-model.ts` reads it), so no production code has a branch for tests. The helper
stand-in is the program's own flag. Nothing else is set but the database's address and the
helper's shortened limits where a case needs them.

- A request matches an exchange when its method and path are the same and its body, parsed as
  JSON, is equal to the recorded body, key order aside. Headers take no part.
- Exchanges are served in the order recorded, each once. A second request equal to the first is
  served the second matching exchange; a request beyond them is unmatched.
- A streamed answer is written back as server-sent events in the recorded order, at once; its
  timing is not replayed (timings are `tests/cli/write-email.test.ts`'s).
- **An unmatched request** is answered with 404 and a body saying no recording matched. The
  requester does not retry a 404 (`src/requester/attempt.ts`: only 408, 429 and 500 upwards are
  retried), so the program ends at once with exit 1. The server keeps every unmatched request,
  and the test fails after the run with a message naming the case, the request's path, the
  nearest recorded exchange (the one of the same path in the same position), the first place in
  the body where they differ, with a short stretch of both sides, and the command to re-record:
  `npm run test:e2e:record -- -t <case>`, which needs the key and the network. Replay never
  forwards to the real service; the replay server has no address of the provider to forward to.

**When a recording goes stale.** Any change to what the program sends, the prompt's text, a
segment's order, the model's name or a request setting, changes the body, so the first request
matches nothing and the case fails with the message above, naming where the body first differs
(for a prompt change, the place in the instructions or input where the text changed). Nothing
passes on a stale recording. A change to our code that sends the same requests but prints,
stores or decides differently is the other kind of failure: the outcome differs from the
recording's, and the test shows the expected and the actual. That one is a defect or a deliberate
change in behaviour; only a deliberate one is re-recorded.

**Record** *(proposed)*. A local server like the replay server, which forwards each request to
the real provider (`https://api.openai.com/v1`, the package's own address) with the real key, and
passes the answer back to the program as it streams, while keeping the exchange. When the case
has run and its hot checks hold, the file is assembled, checked for secrets, written to a
temporary path and moved into place (`AGENTS.md`, rule 8.6). A case whose checks fail writes
nothing, so a recording never pins an email that broke a rule. Record touches only the files of
the cases it ran.

**No secret in a recording.**

- No request header is written, so the `Authorization` header that carries the key cannot be.
- Before writing, the whole file's text is searched for the value of every secret setting the
  program has (`SECRET_VARIABLES` in `src/config/config.ts`, the one list of them), and for the
  key handed to this run. If any is found the file is not written and the test fails, naming the
  setting, never the value (`AGENTS.md`, rule 8.2).
- A test reads every committed file under `tests/e2e/recordings/` and fails on any `Authorization`
  field, on any value of the form of an OpenAI secret key (`sk-` and at least twenty more
  characters), and on any header block at all. It is shown to bite on a scratch copy holding a
  planted key (Tests).

**Choosing a package for recording and replaying HTTP** *(proposed)*. The candidates, judged on
fit only, from what is known of them; none was installed or fetched for this plate, so the
details are to be confirmed at the build's first step:

- `nock` (its "back" modes: record, lockdown, wild map closely onto record, cold and hot),
  Polly.js and Mock Service Worker all intercept requests inside the process that loads them.
  The command runs as its own process (`tests/support/run-cli.ts`), so each would have to be
  loaded into the program by a Node start-up flag, putting test code into the process under test.
  That breaks the plate's premise that the program runs as shipped.
- `talkback` is a recording and replaying HTTP proxy that runs as a server, which fits, and has
  modes for "record new", "never record" and "answer 404 when nothing matches". Its matching
  includes headers unless each is named to be ignored, so every header the `openai` package
  adds, now and in later versions, would have to be listed, and a new one would make every
  recording stale for nothing. It keeps request headers in its files unless told not to, keeps
  one file per exchange, and its message on a miss is general.
- `mockttp` is a well-kept programmable proxy that forwards and lets each exchange be read, but
  has no file format or matching of its own; those would be written on it anyway.
- The project's own servers: `tests/support/local-server.ts` already speaks the wire shapes, and
  `tests/support/openai-stream.ts` the stream's events.

Recommended: the project's own, on `tests/support/local-server.ts`, because what this module
needs is mostly what no package gives: matching by body alone, one file per case holding the
outcome the cold path must reproduce, the secret check by the program's own list, and a stale
message that names the place the prompt changed and the command to run. With `talkback` the same
code would be written as its hooks, beside a list of headers to keep up to date. If the owner
prefers a package, `talkback` is the one, and only `tests/e2e/support/` changes; the tests below
stand as written.

**CI** *(proposed)*. `.github/workflows/checks.yml` gains a step in the existing `checks` job,
after "Tests": "End-to-end tests, from recordings", running `npm run test:e2e`. It needs no
secret, as the workflow's opening comment already says of every step. `npm run check` gains the
same command after `npm test`, so the push hook runs what CI runs.

## Tests

Written first, each run and seen to fail for the right reason before its code
(`AGENTS.md`, rule 3). The support code's tests run under `npm test`; the end-to-end runs under
`npm run test:e2e`.

`tests/e2e/mode.test.ts`:

- `E2E_MODE` unset is cold; `cold`, `hot` and `record` are taken; any other value is refused,
  naming the setting and the three values;
- `hot` or `record` with `CI` set is refused before any case runs;
- `hot` or `record` with no key is refused, naming `OPENAI_API_KEY`.

`tests/e2e/replay-server.test.ts`, against the real OpenAI provider and handler pointed at the
server, with a recording written in the test:

- a request whose body equals the recorded one is answered with the recorded events, and the
  handler returns the recorded text;
- the same request with different `Authorization`, `Idempotency-Key`, `X-Request-Id` and package
  headers still matches;
- a body differing in one word of the instructions is answered 404, is not retried, and the
  failure message names the path, the first differing place, and the record command;
- two equal requests are served the two recorded answers in order; a third is unmatched;
- the server never sends a request onward (a local server standing for the provider receives
  nothing).

`tests/e2e/recorder.test.ts`, with a local server standing for the provider:

- a request is forwarded, its streamed answer reaches the caller whole, and the file holds the
  request's body and the answer's events in order;
- the file holds no header, and the key handed to the run appears nowhere in it;
- an answer that repeats the key makes the recorder refuse to write and name the setting;
- the file is written to a temporary path and moved, and a case that failed writes nothing.

`tests/e2e/recordings-hold-no-secret.test.ts`: every file under `tests/e2e/recordings/` is free
of `Authorization`, of headers, and of any value of the form of an OpenAI key. Shown to bite by
running it against a scratch folder holding a file with a planted key.

`tests/e2e/collection.test.ts`: `npm test`'s configuration collects no `*.e2e.test.ts`, and
`vitest.e2e.config.ts` collects only those.

`tests/e2e/write-email.e2e.test.ts`, one test per case:

- **cold**: standard output is exactly the recording's; the exit code is the recording's (0); the
  lines of standard error, placeholders aside, are the recording's (the run's key, the helper's
  lines, each draft's status and each issue's rule, the alignment line, the key and the log);
  the email's body does not appear on standard error; the run read from the test database
  (`tests/support/database.ts`) has the case's inputs, the email printed, and each draft's
  guard verdicts, equal to the recording's; then `--resume` with the run's key prints the same
  email, exits 0, and the replay server receives no request;
- **hot and record**: exit code 0; standard output is one email: the greeting for the tone, a
  body of three paragraphs (an introduction tailored to the company, the problems Raphie can
  solve for it, a call to action, as `plans/10-agent.md` and the `email_form` segment
  decide), and the sign-off for the tone; the company's name is in the body; each of the six
  conditions of `plans/12-guards.md`, run on the printed body, holds, so what was printed is what
  was passed; standard error holds the run's key and a `passed` status, and not the body; the
  run is stored under the key printed.

How each guard is shown to bite (`AGENTS.md`, rule 3.2), at the build:

- a prompt segment's text changed in a scratch copy: the cold case fails as stale, naming the
  place;
- the sign-off left off the printed email: the cold case fails on standard output;
- the replay server made to forward on a miss: the replay test's "never sends onward" fails;
- the header block let into the file: the recorder's and the committed files' tests fail.

## Rollout

1. The mode setting, its refusals, the two configurations and the three scripts. Check:
   `tests/e2e/mode.test.ts` and `tests/e2e/collection.test.ts` fail, then pass.
2. The replay and recording servers, against local servers only. Check: the replay, recorder
   and no-secret tests fail, then pass, and each is shown to bite.
3. The first case, `riverline-direct`, written as a cold test with no recording: it fails, saying
   there is no recording and naming the record command, which proves the miss is loud. Then a
   person with the key runs `npm run test:e2e:record -- -t riverline-direct`, a paid call of a
   few model requests, and reads the file whole before committing it (`AGENTS.md`, rule 9.7).
   Check: the cold case passes with no network, and fails as stale when a prompt segment is
   changed in a scratch copy. Needs `write-email` built through its alignment line
   (`plans/02-command-line.md`, rollout steps 3 to 6).
4. `apexpay-warm` and `helper-down`, the same way. `rewrite-after-rejection` once `--resume` is
   built (`plans/02-command-line.md`, step 5).
5. CI: the step in `.github/workflows/checks.yml` and the command in `npm run check`. Check: the
   run on GitHub after the owner's next push shows the step, green, with no secret configured.
6. A hot run by hand of every case; its output and request log read, and what it showed reported.

Settings: `E2E_MODE`; `OPENAI_API_KEY` for hot and record only; the helper's limit settings
(`HELPER_MAX_ATTEMPTS`, `HELPER_FIRST_BACKOFF_MS`) shortened for `helper-down`. No new setting
in the program.

## Open in this plan

- OPEN-39: in the hot and record paths, whether the helper is the real endpoint or the program's
  own stand-in with a fixed answer.
- OPEN-40 *(gap, not an owner call)*: plate 07 still says a test never calls a live model, and
  proposes replay by a provider that plays recordings, where this plate has hot tests that do
  and replay by a local server.

## Decided

- 2026-12-23: The cold-path end-to-end tests are part of CI.
- 2026-12-23: The end-to-end tests drive the command line: the command that writes an email,
  given a business's name, with the other inputs it needs.
- 2026-12-23: The record path re-records the cold path's recordings by running in hot mode.
- 2026-12-23: The cold path runs against recordings of the models, to pin the harness's
  behaviour in CI.
- 2026-12-23: The hot path runs against the real models and is designed to be run outside CI.
- 2026-12-23: There is an end-to-end test module with three paths: hot, cold and record.

## Change log

- 2026-12-23: Plate written. Nothing of it is built. It needs `write-email`
  (`plans/02-command-line.md`), which is not yet in this branch. OPEN-39 and OPEN-40 logged.
