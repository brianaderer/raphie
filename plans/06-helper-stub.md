# 06 — Helper stub

[← Index](00-index.md) · [01 Requester](01-requester.md) · [02 Command line](02-command-line.md) · [Open questions](90-open-questions.md)

## Goal

A stand-in for the go-to-market helper endpoint that runs on the developer's machine, so the
tool can be built, run and tested with no network. It is the helper the tool asks by default
(decided 2026-12-23, below; why is in `docs/helper-endpoint-outage.md`). A flag or an
environment variable names the scenario it plays, and a person may set an address of their own
in its place.

The stand-in behaves as the brief says the helper should:
usually fast, occasionally several seconds, a 503 a small share of the time, and a `confidence`
between 0 and 1.

It is a real HTTP server on a local port, not a function swapped in for the
network call, so the requester, its limits, its retries and the request log are all exercised
exactly as they are against any other address.

## Flow

```mermaid
flowchart TD
  S[a command that asks the helper starts] --> V{which scenario?}
  V -- "the flag's, when --helper-stub is given" --> K{a known scenario?}
  V -- "else the one HELPER_STUB names" --> K
  V -- "else, with no HELPER_URL set: modelled" --> L
  V -- "else, a person set HELPER_URL" --> R[helper URL is HELPER_URL; no stand-in is started]
  K -- yes --> L[start the stand-in on 127.0.0.1, free port]
  K -- no --> E[stop: name the flag or the variable and list the scenarios, exit 2]
  L --> U[helper URL is the stand-in's for this run, whatever HELPER_URL says]
  L -- cannot listen --> F[stop: say why, exit 1]
  U --> Q[request arrives]
  R --> Z[requests go out as before]
  Q --> M{POST /company-analysis?}
  M -- no --> N[404]
  M -- yes --> B{body is JSON with a non-empty name?}
  B -- no --> C[400]
  B -- yes --> D[scenario decides: delay, then 503 or 200 with hints]
  D --> X[program ends: the stand-in is closed]
```

## Data model

**The helper the tool asks** is its own stand-in, by default (decided 2026-12-23, below). A
command that asks the helper (`write-email`, `test-endpoint`, and `resume`, which can resume an email
run whose helper failed) starts the stand-in for the run
and closes it at the end. The program holds no address of its own for any other helper.

**The scenario** is, in this order: the one the flag names; else the one the environment
variable `HELPER_STUB` names; else `modelled` (`plans/14-helper-mock.md`). A value of
`HELPER_STUB` that is no scenario is a configuration error that names the variable and lists the
scenarios, with exit code 2.

**The address.** `HELPER_URL` is an address a person sets themselves, for any server that keeps
the helper's contract. It is asked only when neither the flag nor `HELPER_STUB` names a
scenario; no stand-in is started then. *(This replaces the address having a built-in value when unset.)*

**The flag.** `--helper-stub <scenario>` *(spelling proposed)*, given to the program before the
command, as in `npm run cli -- --helper-stub as-specified test-endpoint`. The program starts
the stand-in, uses its address for that run in place of `HELPER_URL`, and closes it at the end.
With the flag and no scenario, the scenario is `as-specified`. The scenarios:

| Scenario | What the stand-in does |
|---|---|
| `as-specified` | What the brief describes: most answers at once, about one in ten after 3 to 8 seconds, about one in ten a 503, the rest 200 with hints |
| `always-unavailable` | Every valid request gets a 503, with the body in `docs/helper-endpoint-outage.md` |
| `high-confidence` | Always 200 at once, `confidence` 0.85 |
| `low-confidence` | Always 200 at once, `confidence` 0.15 |
| `modelled` | Not the stub: the helper mock (`plans/14-helper-mock.md`), served by the stub's server, which has a real model make up the hints for any company, for testing, and draws the `confidence` at random. One real model call per helper request; needs `OPENAI_API_KEY`. A body with a `description` and no `name` is accepted. |

**The hints.** The response has the brief's shape: `vertical`, `companyType`,
`operatingRegions`, `supportMotion`, `isCryptoRelated`, `kycAmlIntensity`, `confidence`. The
stand-in has no model, so it holds a small table of answers for the company names the brief
uses (Big Bet Sports, Riverline Sportsbook, ApexPay Gaming), each with high confidence, and one
answer with low confidence for any other name: an endpoint that does not know a
company is what low confidence means.

**Chance.** The delay and the 503 in `as-specified` are drawn from a source of random numbers
that is handed to the stand-in, so a test supplies its own and gets the same result every time.

The stand-in keeps nothing between runs.

## Edge contracts

**Settings** (`src/config/config.ts`): `Settings` holds the helper's URL only when a person set
`HELPER_URL`; a value that is not a URL is refused, naming the variable.
`readHelperStubScenario` reads `HELPER_STUB` against the list of scenarios it is handed.

**The program** (`src/cli.ts`): reads the flag before the command's name, works out the scenario
as above for a command marked as asking the helper, starts the stand-in, and hands the command
the stand-in's URL as the helper's. The flag given before a command that does not ask the helper
still starts the stand-in, as it always did; the variable and the default do not.

**The stand-in** (`src/helper-stub/`): started with a scenario and a source of random numbers;
gives back its URL and a way to close it. It keeps the helper's contract, as measured
(`docs/helper-endpoint-outage.md`): `POST /company-analysis` with `{ "name": "<company>" }`; 400 for a body that
is not JSON or has no usable `name`; 404 for any other path or method; `x-request-id` echoed.

**The command line** (`plans/02-command-line.md`): `test-endpoint` offers the helper's URL from
the settings as its default. When the stand-in is started, by the flag, the variable or the
default, it offers the stand-in's URL as its default, and says in its first line that the
stand-in is answering and which scenario it plays, so no one mistakes its answer for another
address's. `write-email` and `resume` say the same sentence on standard error, just before the
line that says the helper is being asked.

## Tests

Written first, in `tests/helper-stub/helper-stub.test.ts`:

- a valid request under `high-confidence` gets 200 and every field of the brief's shape;
- `low-confidence` and `high-confidence` differ in `confidence` as named;
- a name from the table gets its own answer; an unknown name gets the low-confidence one;
- `always-unavailable` answers 503 every time;
- under `as-specified`, a supplied random source that says "fail" gives 503, one that says
  "slow" delays the answer, and one that says neither answers at once;
- a body with no `name`, and one that is not JSON, get 400; a `GET` gets 404.

In `tests/config/config.test.ts`: `HELPER_URL` unset or empty gives no address; set, it is used;
a value that is not a URL is refused, naming the variable. `HELPER_STUB` unset or empty names no
scenario; a scenario is returned; any other value is refused, naming the variable and the
scenarios.

In `tests/cli/helper-stub-flag.test.ts`:
- with `--helper-stub high-confidence` and no URL given, `test-endpoint` prints a 200 with
  hints and says the stand-in answered;
- the flag wins over a `HELPER_URL` that points elsewhere, and nothing is sent there;
- an unknown scenario is refused with exit 2, naming the flag and the scenarios;
- without the flag, `test-endpoint` with no URL goes to `HELPER_URL`;
- `HELPER_STUB` naming a scenario, with no flag: `test-endpoint` is answered by the stand-in and
  says so; it wins over a `HELPER_URL` that points elsewhere, and nothing is sent there; the flag
  wins over it; a value that is no scenario is refused with exit 2;
- with no flag, no `HELPER_STUB` and no `HELPER_URL`: `test-endpoint` is answered by the
  stand-in playing `modelled`; without the model's key it stops with exit 2 naming the key; a
  command that does not ask the helper starts no stand-in and needs no key.

In `tests/cli/write-email.test.ts`: with `HELPER_STUB` naming a scenario and no flag, the hints
come from the stand-in and the address in `HELPER_URL` is never asked.

## Rollout

1. Settings and the stand-in, with the tests above.
2. The program starts it when the flag is given. Check:
   `npm run cli -- --helper-stub as-specified test-endpoint`, run several times, shows fast
   answers, slow ones and 503s that the requester retries, all in the log.
3. `.env.example` gains `HELPER_URL`; the README gains the flag and its scenarios.

## Open in this plan

Nothing logged. The flag's spelling is *(proposed)*.

## Decided

- 2026-12-23: The stand-in is the helper the tool uses by default, in the modelled scenario;
  HELPER_STUB chooses another scenario and the flag wins for one run. This replaces the flag
  being the only switch.
- 2026-12-23: *(superseded, see above)* The stand-in is started by a flag on the command, and
  the helper's address is an environment variable. This replaces one environment variable doing
  both.
- 2026-12-23: The rest of this plate is agreed: a real server on a local port, the four
  scenarios, and the table of answers with low confidence for an unknown name.
- 2026-12-23: *(The switch is superseded, see above.)* The helper endpoint gets a stand-in for
  offline work, switched on by an environment variable. The build proceeds against it while the real endpoint is down.

## Change log

- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/helper-stub/` serves the four scenarios on a local port, `src/cli.ts` starts the stand-in by the flag, by `HELPER_STUB` or by default, and `tests/helper-stub/` and `tests/cli/helper-stub-flag.test.ts` pass. Items marked proposed in this plate were built as written and stand as built.
- 2026-12-24: Wording brought into line with the tool as built, in the commit that adds this entry, with no change in behaviour: the Goal
  says the stand-in is the helper the tool asks by default, and no longer that a flag starts it
  while another endpoint is down; the flow, the scenario table and the edge contracts speak of
  the helper's contract. The outside endpoint is described in `docs/helper-endpoint-outage.md`.
  The comments in `src/helper-stub/helper-stub.ts`, two test names and
  `docs/architecture/helper-stub.md` were reworded the same way.
- 2026-12-24: A move with no change in behaviour, in the commit that adds this entry. The
  scenario names and their type (`SCENARIOS`, `StandInScenario`, `MODELLED_SCENARIO`) and the
  function that starts the stand-in moved out of `src/cli/` into `src/helper-stand-in/`
  (`scenarios.ts`, `helper-stand-in.ts`), so the smoke suite no longer imports the command
  line. `src/cli/stub-flag.ts` keeps the reading of the flag and the check of a typed name,
  which `src/cli.ts` now calls before it starts the stand-in. Documented in
  `docs/architecture/helper-stand-in.md`.
- 2026-12-23: Clean-code fixes, no change in behaviour (`f11db9b`): the stand-in's statuses are
  named, and the high- and low-confidence answers are made by one function. The tests in
  `tests/helper-stub/` pass unchanged.
- 2026-12-23: The commits of the entries below that name only their own commit: the line saying
  the stand-in is answering is `02eb6da`; `resume` given the stand-in is `b86d87c`; the stand-in
  as the default helper is `33600bd`.
- 2026-12-23: `write-email` and `resume` now say that the stand-in is answering and which
  scenario it plays, as `test-endpoint` did alone, in the commit that adds this entry. The
  sentence is `standInLine` in `src/cli/command.ts`; `src/cli/email-status.ts` prints it before
  the line that says the helper is being asked. Tests in `tests/cli/write-email.test.ts` and
  `tests/cli/resume.test.ts`. The four end-to-end recordings of email runs were made again,
  since each pins what the run prints.
- 2026-12-23: The release line (`release/2026-12-23-f104812`) joined this one, in the merge
  commit that adds this entry, bringing the one `resume` command. `resume` is marked as asking
  the helper (`src/cli/resume.ts`), so it gets the stand-in on the same scenario rules as
  `write-email`: an email run that failed because the helper was unavailable asks the helper
  again when resumed, and with no `HELPER_URL` set there is still no outside address to ask.
  `src/cli/email-run.ts` takes the helper's address through `helperUrlOf`. Held by two tests in
  `tests/cli/resume.test.ts`, the second seen to fail before `resume` was marked.
- 2026-12-23: The stand-in made the default helper, in the commit that adds this entry.
  `src/cli.ts` starts it for `write-email` and `test-endpoint` on the scenario the flag names,
  else the one `HELPER_STUB` names (`readHelperStubScenario` in `src/config/config.ts`), else
  `modelled`, unless a person set `HELPER_URL`. The built-in address of the outside endpoint and
  its fallback are removed from `src/config/config.ts`, so `Settings` has a helper URL only when
  `HELPER_URL` is set. Consequence: `write-email` with nothing set makes one more model call,
  the stand-in's, and `test-endpoint` with nothing set needs the model's key. The flow, the data
  model, the edge contracts and the tests above were changed to match. Tests in
  `tests/config/config.test.ts`, `tests/cli/helper-stub-flag.test.ts` and
  `tests/cli/write-email.test.ts`, each seen to fail with the change undone.
- 2026-12-23: The commits of the two entries below: the scenario `modelled` and the server that takes
  any responder were built in `742cfa6`, and the made-up hints and random `confidence` in `42bdcf6`.
  The tests in `tests/helper-stub/` and `tests/cli/` pass.
- 2026-12-23: The `modelled` scenario's row says what the helper mock now does: a real model
  makes up the hints for testing and the mock draws the `confidence` at random
  (`plans/14-helper-mock.md`). The stub's own scenarios are unchanged.
- 2026-12-23: The scenario `modelled` added, for the helper mock (`plans/14-helper-mock.md`). The
  server now takes any responder (`startHelperServer`), sends an answer that is worked out over
  time, ends a held answer's wait when its asker goes, and, for the mock only, accepts a body with
  a `description` and no `name`. The stub's four scenarios and their tests are unchanged.
- 2026-12-23: Built (`e41042d`): a slow answer's wait ends when the asker goes or the stand-in closes. The
  timer left behind had kept the program running for up to eight seconds, and that was why the flag's
  test had timed out (OPEN-17). A program that abandons an hour-long answer was run and ended at once.
  Tests of this, and of the flag given bare before a command, are in `tests/helper-stub/helper-stub.test.ts`
  and `tests/cli/helper-stub-flag.test.ts`.
- 2026-12-23: Built (`2535d9e`): reading the flag is a module of its own, `src/cli/stub-flag.ts`, tested
  in `tests/cli/stub-flag.test.ts` without a process. That replaces the one test that used real chance
  (OPEN-17 resolved). Tests added in `cdcd462`: a name of only spaces gets 400, and the stand-in is not
  said to answer when another address is given. All pass.
- 2026-12-23: The README gained the flag, its scenarios and `HELPER_URL`. The listed tests exist and
  pass, except that one of the flag's tests uses real chance and can time out (OPEN-17).
- 2026-12-23: Built (`60f0baa`) as planned. `.env.example` lists `HELPER_URL`.
- 2026-12-23: The switch changed to a flag plus `HELPER_URL`; proposed marks removed from what
  was agreed.
- 2026-12-23: Plate written.
