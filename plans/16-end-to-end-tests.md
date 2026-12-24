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
  the provider gave, event by event as it arrived. A local server plays the answers back. Cold
  needs no key and no network, and pins the harness's behaviour in CI. "The harness" here is
  everything of ours around the model: the command, the graph, the guards, the database, the
  checkpointer and what is printed.
- **Record**: a hot run that also writes what passed between the program and the provider into
  the recordings, replacing the cold path's files for the cases it ran.

**A first version.** This module is the framework and the basic cases, and is expected to be
improved on. It now holds the cases of the one resume (The cases, below). A fuller version adds
a check against a helper at an address of a person's own, which no path calls today; a case whose recording holds a
rejected draft and its rewrite; and more cases than the basics.

**What each path proves, and what it cannot** *(proposed)*:

| Path | Proves | Cannot prove |
|---|---|---|
| Cold | Given the words a real model once wrote to the program's real prompt, the program prints the same email, the same statuses and the same exit code, and, once the email cases and the `resume` command are in, stores the same run and resumes without calling anything. Any change to our code that alters any of that fails CI. The answers it parses are real ones, not written by hand. | That today's model still answers well, or that the provider still answers in that shape today. A recording fixes the words, so it says nothing about quality. |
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
said so in the same commit as this module's first build.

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

- `caseName`: the case's name; `recordedAt`: when; `commit`: the commit the program was run from;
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
  put as named placeholders (the run's key, the log's path, durations and times); and, with the
  email cases, the stored run as read back from the database (`tests/e2e/support/stored-run.ts`:
  the run's status, inputs and failure, its rows in `emails`, and each attempt's step, service,
  number, status and outcome), without the columns that differ by run. As built, standard output and standard error are both kept line by line
  with ids (`<id>`), durations (`<n> ms`), the log's path (`Log: <path>`) and the port of a
  server on this machine (`http://127.0.0.1:<port>`) as placeholders
  (`tests/e2e/support/outcome.ts`). The placeholders are applied to the recorded lines again when
  they are compared, so a recording made before one was added still compares. A block of a
  stream that carries no data, such as the `: keep-alive` comments the real service sends while
  the model is thinking, is kept as its text and written back as it came. Each email case sets
  both slow-alert limits beyond any answer, since an alert depends on how fast the real model
  answered, and cuts the helper's retries to two.

Which exchanges are recorded: the completions the email graph asks for (each draft, the
rewrite after a rejection among them) and the embeddings request of the alignment score
(`plans/12-guards.md`). The helper is not recorded: on every path its answer comes from the
program's own stand-in (`plans/06-helper-stub.md`) with a fixed answer per case, so it is the
same on all three, and only the models are real.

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
| `helper-down` | as `riverline-direct` | `always-unavailable`, its retries shortened by the helper's limit settings | no email is written, the failure is reported and the exit code is 1 (row C15; decided 2026-12-23, below). *(Superseded: the email is written from the description alone.)* |

`helper-down` is the case of a helper that answers 503 to every request. It makes no model request on any path, so its
recording holds no exchange, only the outcome: the lines printed, the exit code and the stored
run.

Built: the three email cases, named in the tests `write-email riverline direct high confidence`,
`write-email apexpay warm low confidence` and `write-email riverline direct helper unavailable`
(`tests/e2e/write-email.e2e.test.ts`), with the brief's two examples word for word; and, built
first, before the email command was in this branch, `test-model says hello`
(`tests/e2e/test-model.e2e.test.ts`), the `test-model` command asked to say hello to Jane in one
sentence, which proves the machinery whole with one model call.

**The resume cases**, in `tests/e2e/resume.e2e.test.ts`, drive the one command that continues a
run, `resume <run key> [--from <checkpoint id>]` (`plans/11-checkpointer.md`). A case may run
several commands one after another, each its own process against the same database and the
same model provider, each made from what the ones before it printed, as a person reads a run's
key and a checkpoint's id off the screen (`followedBy`); and it may say what each command was
to send the provider (`checkRequests`), which is checked where a server on this machine sees
the requests, on the cold and record paths. The recording then holds every command's exchanges
in order, and its outcome holds what the last command printed, with each command before it
under `commandsBefore`. Built *(proposed)*:

| Case | Commands | What it proves |
|---|---|---|
| `resume a finished test-model run from its last checkpoint` | `test-model`, then `resume <key>` | the resume sends nothing and prints the saved answer |
| `resume a test-model run from its first checkpoint` | `test-model`, `list-checkpoints <key>`, `resume <key> --from <the input checkpoint>` | the request sent again is identical to the first, field for field |
| `resume a write-email run from its last checkpoint and from earlier ones` | `write-email` (the brief's first example, the stand-in at high confidence), `resume <key>`, `list-checkpoints <key>`, `resume <key> --from <the hints checkpoint>`, `resume <key> --from <the passed draft's write checkpoint>` | the plain resume sends nothing and prints the saved email; from the hints, the first draft's request is built again identically; from the passed draft, the score's request is identical and the same email is printed |
| `resume a test-model run from a checkpoint it does not have` | `test-model`, then `resume <key> --from <a new id>` | exit 2, naming the id, nothing sent, no second run |
| a run key no run has | `resume <a new key>` | exit 2, naming the key, nothing sent, no run created; it needs no recording, since no model is asked on any path |

A resume that asks the model again gets the model's own new words on the record path, so the
case from the first checkpoint and the one from the hints check that the request is identical,
not the answer; the cold path then pins what was printed to the recording.
`rewrite-after-rejection`, which would stop a run part-way with a rejected draft and resume it,
is not built.

## Edge contracts

**Choosing the path** *(proposed)*. One setting, `E2E_MODE`: `cold` (also when unset), `hot` or
`record`. Three scripts wrap it, so no one types it:

```
npm run test:e2e                    # cold: no key, no network
npm run test:e2e:hot                # hot: needs OPENAI_API_KEY and the network
npm run test:e2e:record [-- -t <case>]   # record: as hot; rewrites the files of the cases run
```

The key for hot and record is read from the test's environment, not from `.env` (a person loads
it into the shell first, as `README.md` shows), and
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

`tests/e2e/write-email.e2e.test.ts`, one test per case. Each case that writes an email runs two
commands, each a process of its own: `write-email`, then `show-email <the key it printed>`.

- **every path, cold, hot and record alike**, asserted from the run and the database themselves
  and never from a recording (`checkOnEveryPath`): the run's row is marked succeeded, with no
  failure, and holds the four inputs; exactly one email row exists, whose body is the email
  printed, byte for byte, whose recipient, company, tone and description are the inputs, and
  whose hints are the stand-in's whole answer, with whether the model was given any of it and its
  confidence (used at 0.85, not used at 0.15); one attempt on the helper is stored, answered
  200; standard error holds the status line that says what was made of the helper's answer;
  `show-email` exits 0 and shows the run as an email's row is shown, the `To:`, `Tone:` and
  `Description:` lines and then the same email, not the `Prompt:` form the viewer falls back to
  for a run with no row. For `helper-down`: exit code 1, standard output empty, the line saying
  no email was written because the helper was unavailable, an attempt answered 503, no draft or
  hints line; the run's row is marked failed with why; no email row exists; two attempts on the
  helper are stored, both answered 503;
- **cold and record**, where a server on this machine sees the requests (`checkRequests`): each
  request for a draft carries every line of the helper's hints at the high confidence and none
  of them at the low one; `show-email` sends nothing; `helper-down` sends nothing;
- **cold**: standard output is exactly the recording's; the exit code is the recording's (0, or 1
  for `helper-down`); the
  lines of standard error, placeholders aside, are the recording's (the run's key, the helper's
  lines, each draft's status and each issue's rule, the alignment line, the key and the log);
  the email's body does not appear on standard error; the run read from the test database
  (`tests/support/database.ts`) has the case's graph, inputs, the email row with its tone, and
  each attempt on an outside service, equal to the recording's; what `show-email` printed is the
  recording's *(superseded: the run read from the test database has each draft's guard verdicts;
  as built, the stored run holds no email row, OPEN-47)*;
- **hot and record**: exit code 0; standard output is one email: the greeting for the tone, a
  body of three paragraphs (an introduction tailored to the company, the problems Raphie can
  solve for it, a call to action, as `plans/10-agent.md` and the `email_form` segment
  decide), and the sign-off for the tone; the company's name is in the body; each of the six
  conditions of `plans/12-guards.md`, run on the printed body, holds, so what was printed is what
  was passed; standard error does not hold the body *(superseded: standard error holds the
  run's key and a `passed` status, and the run is stored under the key printed. No hot check
  read the database or looked for those lines; what is now checked of the stored run is under
  "every path" above)*;
- **hot and record, for `helper-down`**: nothing beyond what every path checks.

`tests/e2e/resume.e2e.test.ts`, the email-resume case, on every path: the email rows of the run,
oldest first, are what `write-email`, the resume from the hints checkpoint and the resume from
the written draft's checkpoint each printed, three rows in all, so the resume of the finished
run, which ran nothing, added none; and `show-email`, run last, shows the row stored last.

`tests/e2e/stored-email.test.ts` and `tests/e2e/shown-email.test.ts` hold those checks
themselves, against rows and output the tests plant: each passes for the right run and fails,
naming what is wrong, for a missing or second row, a body off by one space, a wrong input, hint,
status or failure, and for the viewer's `Prompt:` form.

`tests/e2e/recording-file.test.ts` also holds that a recording is not written when its stored
run is an email run that succeeded with no email row.

How each guard is shown to bite (`AGENTS.md`, rule 3.2), at the build:

- a prompt segment's text changed in a scratch copy: the cold case fails as stale, naming the
  place;
- the sign-off left off the printed email: the cold case fails on standard output;
- the header block let into the file: the recorder's and the committed files' tests fail;
- the `store` step made to store nothing, in a scratch change: the cold email cases fail on the
  check of the database ("exactly one email row is expected"), with their recordings unchanged.

As built, the replay server has no address to forward to, so there is no test of its never
forwarding; the miss is held instead by the test that a miss is answered 404 and not retried.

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
4. `apexpay-warm` and `helper-down`, the same way.
5. The resume cases, once the `resume` command is built and joined here. Built: the five above;
   `rewrite-after-rejection` is not.
6. CI: the step in `.github/workflows/checks.yml` and the command in `npm run check`. Check: the
   run on GitHub after the owner's next push shows the step, green, with no secret configured.
7. A hot run by hand of every case; its output and request log read, and what it showed reported.

Settings: `E2E_MODE`; `OPENAI_API_KEY` for hot and record only; the helper's limit settings
(`HELPER_MAX_ATTEMPTS`, `HELPER_FIRST_BACKOFF_MS`) shortened for `helper-down`. No new setting
in the program.

## Open in this plan

Nothing is logged as open. The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: The end-to-end tests check the stored run and email from the database itself on
  every path, and what `show-email` prints for the run in a process of its own; none of it is
  taken from a recording (OPEN-47).
- 2026-12-23: A recording is refused at write time when a succeeded email run has no email row.
- 2026-12-23: When the helper is unavailable after the requester's retries, no email is
  written; the command reports the failure and exits non-zero. This replaces the decision that
  the email is written without hints.
- 2026-12-23: The end-to-end suite holds cases for the one resume, recorded with live model
  calls, and they run on the cold path in CI with the other cases.
- 2026-12-23: This module is a first version: the framework and the basic cases. It is expected
  to be improved on.
- 2026-12-23: On every path the program's own helper stand-in gives a fixed answer per case, and
  only the models are real; one case uses a helper that is always unavailable, because that is
  what every real user meets today. (OPEN-39)
- 2026-12-23: The cold-path end-to-end tests are part of CI.
- 2026-12-23: The end-to-end tests drive the command line: the command that writes an email,
  given a business's name, with the other inputs it needs.
- 2026-12-23: The record path re-records the cold path's recordings by running in hot mode.
- 2026-12-23: The cold path runs against recordings of the models, to pin the harness's
  behaviour in CI.
- 2026-12-23: The hot path runs against the real models and is designed to be run outside CI.
- 2026-12-23: There is an end-to-end test module with three paths: hot, cold and record.

## Change log

- 2026-12-23: All ten cases recorded again with a live model, on the code that stores the
  alignment score's embeddings request, so no recording holds a row added by hand.
- 2026-12-24: `main` at `621871a` joined the branch that gathers four fixes, in the merge commit
  that adds this entry. Main's four email recordings were taken whole, and the expected
  `alignment` rows were added again to the three runs that make the embeddings request, where
  the cold run stores them: one after the `write` row in `write-email riverline direct high
  confidence` and in `write-email apexpay warm low confidence`, and three in the `write-email`
  resume case. Only `outcome.storedRun.attempts` changed; the stored email rows and the
  exchanges are main's, and nothing was recorded again. The nine cases pass cold.
- 2026-12-24: Built, in the commit that adds this entry: a fourth email case,
  `write-email riverline direct low confidence` (`tests/e2e/write-email.e2e.test.ts`): the
  inputs of the Riverline high-confidence case, unchanged, with the stand-in's `low-confidence`
  scenario, so the suite again holds one company description written with and without the
  helper's hints (`docs/challenge-criteria.md`, row C18). Since the unavailable helper stopped
  ending in an email, the two emails written were of different companies. The cold case first
  failed for want of a recording, naming the record command. The owner made the recording in
  his own shell, from `621871a`, because the record path takes the key only from the
  environment: `tests/e2e/recordings/write-email-riverline-direct-low-confidence.json`, two
  model requests (one for the draft, one for embeddings), the first draft passing. No other
  recording changed, and the cold path then passed all ten cases. With one word of the status
  line changed in `src/cli/email-status.ts`, in a scratch change, the new cold case failed on
  that line.
- 2026-12-24: A hot run of every case, by hand, after the recordings below were made:
  `npm run test:e2e:hot` at `b6209d9`, with the real model and the stand-in helper. All nine
  cases passed (`Tests  9 passed (9)`, 43 seconds): `test-model says hello`; the three resumes of
  a `test-model` run; `write-email riverline direct high confidence`; `write-email apexpay warm
  low confidence`; `write-email riverline direct helper unavailable`; `resume a write-email run
  from its last checkpoint and from earlier ones`; and the resume of a key no run has. On that
  path each email case checked its run row and email row in the database and what `show-email`
  printed. This is rollout step 7 for the cases that exist; `rewrite-after-rejection` is still
  not built, so the plate keeps its draft mark.
- 2026-12-24: The four email recordings were made again, one case at a time, from `586eb81`
  (`bfe0576`): the three `write-email` cases and the email-resume case. Each was read before it
  was committed. The cold path then passed all nine cases without a key, and still did after
  `prompt/closing-paragraph` at `62ebbc0` was merged, which made none of them stale. With the
  `store` step made to store nothing, in a scratch change, the cold path failed the two cases
  that write an email on "exactly one email row is expected for the run" and the resume case on
  "the stored bodies, oldest first", with the recordings unchanged.
- 2026-12-24: Built, in the commit that adds this entry: `checkOnEveryPath`, a check each case
  may give that runs on all three paths after its commands
  (`tests/e2e/support/end-to-end-case.ts`); the email cases' checks of the database and of
  `show-email` (`tests/e2e/support/stored-email.ts`, `tests/e2e/support/shown-email.ts`); the
  hint lines in the model's request; the refusal to write a recording of a succeeded email run
  with no row (`tests/e2e/support/recording-file.ts`); `readStoredRun` given every command's
  result. The Tests section is corrected to what the code does: it had listed, for hot and
  record, that standard error holds a `passed` status and that the run is stored under the key
  printed, and no check did either. The recordings of the four email cases are stale at this
  commit and are made again in the next, since a recording names the commit it was made from.
- 2026-12-24: Wording brought into line with the tool as built (`10e9c33`), with no change in behaviour: the fuller version is said to add a check against a helper at an address of a person's own, in place of "the real helper".
- 2026-12-24: Checked on the owner's instruction to mark the plates that are built; this one keeps its draft mark, because it is built in part. Not built: the case `rewrite-after-rejection` is not built (rollout step 5), and no hot run by hand of every case is recorded (rollout step 7). The three paths, the replay and recording servers, the email, `test-model` and resume cases, and the step in `npm run check` are built.
- 2026-12-23: `main` at `81dcb43` joined this line, in the merge commit that adds this entry.
  Main's recordings, made again, were taken whole, and the expected `alignment` rows were added
  again to the three runs that make the embeddings request: one in `write-email riverline direct
  high confidence`, one in `write-email apexpay warm low confidence`, three in the `write-email`
  resume case. `write-email riverline direct helper unavailable` now ends with no email at the
  helper's step, makes no embeddings request, and gains none. Only `outcome.storedRun.attempts`
  changed; nothing was recorded again. The nine cases pass cold.
- 2026-12-23: In the commit that adds this entry, the alignment score's embeddings request is
  stored under the run (OPEN-50), so the expected stored run of the four email recordings gained
  its rows: one `alignment` row in each `write-email` recording, three in the resume recording, one
  per embeddings request it replays. Only `outcome.storedRun.attempts` changed, written from what
  the cold run stored; the exchanges are untouched and nothing was recorded again. The nine cases
  pass cold.
- 2026-12-23: Recordings made again twice more. The Riverline high-confidence and ApexPay cases,
  for the condensed background section (`3a60fef`); then the three email cases and the
  `write-email` resume case, because the program now prints that the helper's stand-in is
  answering (`02eb6da`). The cases themselves are unchanged.
- 2026-12-23: The commits of the entries below that name only their own commit: the joining of the
  release line is `b86d87c`; the case of the unavailable helper ending in a reported failure is
  `04c386e`; the recordings for the industry knowledge are `33f5f21`.
- 2026-12-23: The release line (`release/2026-12-23-f104812`) joined this one, in the merge
  commit that adds this entry. The cold path failed two cases: `write-email riverline direct
  helper unavailable`, whose printed resume line is now `resume <key>`, and `resume a
  write-email run from its last checkpoint and from earlier ones`, whose write request carries
  this line's background section, which the release's recording did not hold. Both were recorded
  again with `npm run test:e2e:record -- -t "<case>"`: the first with no model request, the
  second with 5, and both read before they were kept. The other seven passed cold unchanged.
- 2026-12-23: `main` at `f104812` joined this line, in the merge commit that adds this entry. The
  nine cases passed cold after the joining, so nothing was recorded again and no live request
  was made.
- 2026-12-23: The three email cases recorded again (`bfb6041`), because the closing paragraph's
  wording in the prompt had changed (`01f0a77`) and the old recordings no longer matched what the
  program sends. The cases themselves are unchanged.
- 2026-12-23: `write-email riverline direct helper unavailable` now asserts the reported failure
  and exit code 1, with nothing on standard output, in the commit that adds this entry. Its
  recording was recorded again by `npm run test:e2e:record -- -t "<case>"`; it holds no
  exchange, since the run makes no model request, and its stored run is failed with the
  helper's two attempts. The other three recordings were not stale and were left as they were:
  the text sent to the model for a helper that answered did not change.
- 2026-12-23: The three email recordings recorded again from the real model, by
  `npm run test:e2e:record -- -t "<case>"` one case at a time, because the prompt's background
  section gained the industry knowledge (`plans/10-agent.md`) and the cold path reported all
  three stale. Six real model requests, a writing request and an embeddings request each; every
  first draft passed. `test-model says hello` was not stale and was left as it was. In the
  commit that adds this entry.
- 2026-12-23: After the email line joined again at `bfb6041` (8d772bb), the cold run failed one
  case, the write-email resume, whose write step sent the reworded closing instructions no
  recording held. It was recorded again in 3bc135b with 5 live requests and read whole; the email
  line's three write-email recordings pass cold unchanged. OPEN-44 is renumbered OPEN-50.
- 2026-12-23: Built, in ca80fc3: the resume cases (The cases, above), recorded with 11 live
  model requests in all, one case read whole before the rest. `tests/e2e/support/end-to-end-case.ts`
  gains `followedBy` and `checkRequests`; `tests/e2e/support/replay-server.ts` keeps the
  requests it received; `tests/e2e/support/outcome.ts` puts a checkpoint's time (`<time>`) and a
  duration with a fraction as placeholders; the email cases' shared parts move to
  `tests/e2e/support/email-case.ts`. The existing recordings were not made again: the merge of
  this branch left them passing cold once `tests/e2e/support/stored-run.ts` stopped reading the
  `sender_name` column, which this branch drops (da09224). Seen in the resumed email's stored
  run: the score's embeddings request is not stored under the run (OPEN-50).
- 2026-12-23: Built, in the commit that adds this entry: the three email cases, recorded with six
  real model requests (a writing request and an embeddings request each, every first draft
  passing), and the stored run in the cold path's comparison. The first recordings had lost the
  stream's comment blocks, so the replayed stream failed and the program asked again; the
  recorder now keeps such blocks, and the cases were recorded again (six more requests). The
  helper stand-in's port joined the placeholders. Test names are written out, because the test
  runner reads them as written, so `-t "<name>"` finds them. OPEN-47 logged: no email row is
  written.
- 2026-12-23: Built, in the commit that adds this entry: Rollout stages 1 and 2 and the CI step
  of stage 6, proved with one case of the `test-model` command in place of the email command,
  which is not yet in this branch. The mode setting and its refusals
  (`tests/e2e/support/mode.ts`), the replay and recording servers
  (`tests/e2e/support/replay-server.ts`, `tests/e2e/support/recording-server.ts`), the recording
  file and its secret check (`tests/e2e/support/recording-file.ts`,
  `tests/e2e/support/secret-shapes.ts`), the runner (`tests/e2e/support/end-to-end-case.ts`),
  `vitest.e2e.config.ts`, the three scripts, the step in `.github/workflows/checks.yml` and the
  command in `npm run check`. One recording, `tests/e2e/recordings/test-model-says-hello.json`,
  made with one real model call. The plate changed to match: the resume cases wait for the
  `resume` command; the key is read from the environment only; the cold path's comparison does
  not yet hold the stored run; a recording keeps streamed events by name and data rather than
  as bytes; OPEN-39 resolved and OPEN-40 fixed; the plate says this is a first version.
- 2026-12-23: Plate written. Nothing of it is built. It needs `write-email`
  (`plans/02-command-line.md`), which is not yet in this branch. OPEN-39 and OPEN-40 logged.
