# 02 — Command line

[← Index](00-index.md) · [01 Requester](01-requester.md) · [03 Request log](03-request-log.md) · [04 Groundwork](04-groundwork.md) · [Open questions](90-open-questions.md)

## Goal

The program a person runs. For now it has three commands: `test-endpoint`, which calls an endpoint
through the requester of plate 01 and prints what came back; `test-model`, which runs the hello
graph of plate 10 on a prompt, through the handler of plate 07; and `show-log`, which prints a log file in readable form through
the reader of plate 03.

It is stubbed in now, ahead of the email itself, with those commands.

`test-endpoint` exists to drive the requester and the log by hand against a real service before
anything is built on them.

A fourth command, `write-email` *(name proposed)*, is the one the brief asks for, and is built
(`85f3d77`). It asks the brief's four questions at the terminal (the recipient's name, the company's
name, a short description of the company, and the tone, "direct" or "warm"), runs the email
graph of `plans/10-agent.md` on the answers, and prints the finished email. While it runs, the
person is told when the tool is waiting on the helper and is shown the status of each draft as
the guards of `plans/12-guards.md` check it, never the draft's text. The email is printed once,
with the greeting and sign-off the program adds, on standard output and nothing else there, so
it can be piped to a file. After it come the alignment score, the run's key and the log's
path. A run that stopped part-way is resumed by its key (`plans/11-checkpointer.md`). The four
answers can also be given as options, so the command runs without typing.

Three more commands work on recorded runs, and are built: `show-email`, the viewer of
`plans/13-email-viewer.md`; and `list-checkpoints` and `resume`, of `plans/11-checkpointer.md`.

What the brief fixes for this command is stated as the brief's, with its row in
`docs/challenge-criteria.md`; the rest is marked *(proposed)*.

## Flow

```mermaid
flowchart TD
  A[person runs the program] --> B{which command}
  B -- "test-endpoint" --> C{were a URL and a body given as arguments?}
  B -- "show-log" --> S{does the log file exist?}
  S -- "no" --> S2[say which file was looked for, exit 1]
  S -- "yes" --> S3[print each line through the reader, exit 0]
  B -- "none, or write-email" --> WE[write-email: the second diagram]
  B -- "help" --> H[print the usage, exit 0]
  B -- "unknown" --> U[print the usage line, exit 2]
  C -- "no" --> Q[ask for them with readline] --> D
  C -- "yes" --> D{is the body valid JSON?}
  D -- "no" --> U2[say what is wrong with it, exit 2]
  D -- "yes" --> E[requester, plate 01]
  E -- "response" --> P[print status, time taken, attempts, and the body; exit 0]
  E -- "failed" --> X[print the kind of failure and each attempt's outcome; exit 1]
  P --> L[print the path of the log file]
  X --> L
```

*(Proposed: with no command the program runs `write-email`, the obvious thing for a newcomer
following `README.md`; the usage moves to `help`.)*

**`write-email`** *(proposed throughout, except where a row of `docs/challenge-criteria.md` is
named)*. Everything below but the email goes to standard error.

```mermaid
flowchart TD
  A[write-email starts] --> O{"options well formed? (unknown option, empty value, tone not direct or warm)"}
  O -- no --> OX[say what is wrong, call nothing, exit 2]
  O -- yes --> K{OpenAI key set and well formed?}
  K -- no --> KX[name the variable, call nothing, exit 2]
  K -- yes --> D[open the database]
  D -- "cannot be reached or started" --> DX[say what to check, ask nothing, call nothing, exit 1]
  D --> Q[ask each question an option did not answer, in the brief's order]
  Q -- "empty, only spaces, or a tone not direct or warm" --> Q
  Q -- "input ends before all four are answered" --> QX[name the first question left unanswered, call nothing, exit 2]
  Q -- all four --> KEY[make the run's key and print it]
  KEY --> G[the email graph, plan 10]
  G --> HW[status: waiting on the helper, with its limit]
  HW -- "answered" --> HY[status: what the hints add, by their confidence]
  HW -- "fails after the requester's retries" --> HX[no email: that the helper was unavailable, why, each attempt's outcome; the key, how to resume, the log; exit 1]
  HY --> DR[per draft: writing, checking, then passed or rejected with each issue's rule and place]
  DR -- "the model fails after the requester's retries" --> MX[each attempt's outcome; the key, how to resume, the log; exit 1]
  DR -- "the model answers with no text" --> EX[a line naming the model; the key, how to resume, the log; exit 1]
  DR -- "a condition raises" --> CX[the condition's name and error; the key, how to resume, the log; exit 1]
  DR -- "a checkpoint cannot be saved" --> SX[say so; the key, the log; exit 1]
  DR -- "every draft rejected" --> AX[failure: the last draft, labelled rejected, and its issues; no email on standard output; the key, the log; exit 1]
  DR -- passed --> E[standard output: the email, once, greeting and sign-off included]
  E --> AS{alignment score}
  AS -- scored --> AL[a line after the email: both numbers and the model, reported only]
  AS -- "the embedding call fails" --> AN[a line: no score, and why]
  AL --> END[the run's key and the log's path; exit 0]
  AN --> END
```

## Edge contracts

**The person to the program** *(proposed)*.

```
npm run cli -- test-endpoint [url] [--body '<json>']     # from source, while developing
npm start -- test-endpoint [url] [--body '<json>']       # the compiled tool
```

- With no URL, it asks for one, offering the helper's address as the default answer, then asks
  for the body.
- It sends a POST with the body as JSON. Other methods are not needed yet.
- Output goes to standard output; problems go to standard error. Exit code 0 for a response, 1
  for a request that failed, 2 for a command that was written wrong.
- After a request, whether it succeeded or failed, it ends by printing the full path of the log
  file, which the logger supplies (plate 03), so the person can inspect the record.
- A URL given without a body is asked for the body only.

**The program to the requester.** It builds a request and a policy and calls the requester's one
function. It imports nothing HTTP-related itself.

**Packages.** The brief suggests Node's `readline` module for questions, and it is used. For reading the command and its options, `parseArgs` from `node:util` *(proposed)*, because it
covers one command with one option; to be compared with `commander` if commands are added.

### `write-email`

Built on branch `build/write-email` (see the change log); the departures are written below where
they apply, each *(proposed)*. What the brief requires is marked with its row in `docs/challenge-criteria.md`;
everything else is *(proposed)*.

**How it is started** *(proposed)*.

```
npm run cli                                              # no command: write-email, asking all four
npm run cli -- write-email [--recipient '<name>'] [--company '<name>'] [--description '<text>'] [--tone direct|warm]
npm run cli -- resume <run key> [--from <checkpoint id>]  # the one resume, for every graph
npm run cli -- --helper-stub low-confidence write-email  # the stand-in of plan 06, as for the other commands
npm start -- write-email ...                             # the compiled tool, the same options
npm run cli -- help                                      # the usage, exit 0
```

- With no command the program runs `write-email`, because a newcomer following `README.md`
  types the program's name and expects the email. Today no command prints the usage and exits
  2 (tested in `tests/cli/usage.test.ts`); that moves to `help`, which exits 0. An unknown
  command still prints the usage and exits 2.
- The four options exist so the command runs without typing: the tests drive it this way, and
  so can a script. The smoke suite of `plans/15-smoke-and-evals.md` has its own command and
  runs the graph directly, so it does not need them.

**The four questions** (row C2: asked at the terminal, with `readline`, as decided; row C3:
all four asked, and a tone other than the two named not accepted). In the brief's order and
words:

```
Recipient's name:
Company name:
A short description of the company:
Tone (direct or warm):
```

- Only the questions an option did not answer are asked, as `test-endpoint` asks only for a
  missing body.
- An answer is trimmed of the spaces round it. An empty answer, or one of only spaces, is not
  accepted: the question is asked again with a line saying an answer is needed. There is no
  default for any of the four.
- The tone is accepted as "direct" or "warm" whatever its capitals; anything else is asked
  again, naming the two (row C3).
- Input that ends before all four are answered (Ctrl-D at a question, or fewer lines piped in
  than questions left) is a usage error: the first question left unanswered is named, nothing
  is called, no run is made, exit 2. The terminal module today gives an empty answer when input
  has ended (`src/cli/ask.ts`), so it must tell the two apart.
- Piped answers are read one per line, as now. A line that would be refused is refused as typed
  input is, and the next line answers the question asked again.
- Ctrl-C at any point stops the program in the ordinary way. A run already started has had its
  key printed and resumes by it.
- An option with an empty value, or `--tone` with neither word, is refused with exit 2 before
  anything is asked or called, since there is no person to ask again.

**Order of work.** The options are read, then the OpenAI key (as `test-model` reads it), then
the database is opened, and only then are the questions asked, so a person never types four
answers into a run that cannot be saved. The run's key is made once all four are in.

**What the person sees, in order.** All on standard error, except the email.

1. `Run: <key>`, as soon as the run starts, so a run cut off at any point can be resumed.
2. Waiting on the helper (row C14): a line when the hints step starts, saying the tool is asking
   the helper about the company and will wait up to the requester's budget (60 seconds in all,
   at most 20 per attempt, `plans/01-requester.md`). Each failed attempt and each retry is a
   line, as `test-model` prints them. An attempt still unanswered at the helper's slow limit
   (`plans/08-alerts.md`) adds one line saying the tool is still waiting, so a slow answer is
   never silence.
3. What the hints add: one line naming the confidence and which of the three treatments of
   `plans/10-agent.md` it gave (every hint, the broad kind of company only, or the description
   alone). When the helper failed after its retries (row C15) there is no such line and no
   draft: the run ends there, as the table of failures below says.
4. Each draft's status, from the guards' events and never the draft's text
   (`plans/12-guards.md`): `Draft 1: writing`, `checking`, then `passed`, or `rejected` followed
   by each issue's rule and where in the draft it falls. The model's tokens are not printed. A
   model attempt that fails or is retried is a line, as in `test-model`.
5. The email, once, on standard output: the greeting, the body and the sign-off, exactly as the
   program assembled them (`plans/10-agent.md`), followed by a line break. Nothing else is
   written to standard output, so `npm run cli -- write-email ... > email.txt` holds the email
   alone, and the questions go to standard error with the rest.
6. The alignment score, on a line after the email: both numbers and the embedding model, and
   that they are reported only and reject nothing (`plans/12-guards.md`). When the embedding
   call failed, the line says there is no score and why. While the score is not built, no line.
7. `Run: <key>` again and `Log: <path>`, the path the logger supplies (`plans/03-request-log.md`).

The tally's figures, which `test-model` prints, are not printed: they are in the tally's file.

*(Proposed, as built:)* the draft's `writing` line comes from an event of the graph's own, draft
requested, which the write step tells before it asks the model, since the guards' first event
comes only once the draft is written (`plans/10-agent.md`); `checking`, `passed` and `rejected`
come from the guards' events. A line for an attempt or a retry names the service, as
`· helper, attempt 1: answered, unavailable (503), 11 ms` or `· model, retry in 6 ms`; an attempt
that answered with a usable answer has no line. The alignment line reads `Alignment, reported
only and rejecting nothing: tone alignment <n>, input-output correlation <n> (<model>).`, or
`Alignment: no score, because <reason>.` When input is not typed at a terminal it is not echoed,
so the terminal module ends each question's line itself. `help` prints to standard output.

**Failures, and the exit codes** of `src/cli/command.ts` (0 succeeded, 1 tried and did not
succeed, 2 written wrong).

| How the run ends | What the person sees (standard error) | Standard output | Exit |
|---|---|---|---|
| an email, with hints | as above | the email | 0 |
| an email, no alignment score | as above, with the line saying why there is no score | the email | 0 |
| the helper fails after the requester's retries (row C15) | `No email: the helper was unavailable, and no email is written without its answer.`, then why and each attempt's outcome, the key, that the run can be resumed with `resume <key>` (the helper is asked again), the log; no draft is asked for | nothing | 1 |
| the helper answers with something that is not an object of hints | `No email: the helper's answer could not be read, and no email is written without it.`, then `The helper's answer is not an object of hints.`, the key, how to resume, the log; the helper is asked once and no draft is asked for | nothing | 1 |
| the model fails after the requester's retries | each attempt's outcome, the key, that the run can be resumed with `resume <key>`, the log | nothing | 1 |
| the model answers with no text | a line naming the model and saying it answered with no text, the key, that the run can be resumed with `resume <key>`, the log; no stack trace | nothing | 1 |
| every draft rejected | a failure: the last draft, labelled as rejected and not an email, with each of its issues, and how many drafts were written; the key, the log | nothing | 1 |
| a condition raises | the condition's name and its error, the key, that the run can be resumed, the log | nothing | 1 |
| a checkpoint cannot be saved | that the run stopped because a step with no checkpoint could be repeated on resume (`plans/11-checkpointer.md`), the key, the log *(not built: the saver's own error is not a named error yet, OPEN-26, so it is raised as a program error after the key and the log are printed)* | nothing | 1 |
| the database cannot be reached or started | what to check, as `test-model` says it today; nothing asked, nothing called | nothing | 1 |
| an option or a setting written wrong, the key missing or malformed, input ended early | what is wrong, naming the option, variable or question; nothing called | nothing | 2 |

Alerts (`plans/08-alerts.md`) print to standard error as they do for every command.

**Resuming** (`plans/11-checkpointer.md`). `write-email` has no resume option of its own. An email
run is resumed with `resume <key> [--from <checkpoint id>]`, the one command that resumes every
run, whichever graph it ran. It asks nothing: the inputs are in the run's state, and a run's
inputs cannot change. *(Superseded: `write-email --resume <key>`, refused with exit 2 when given
with any of the four options.)*

- A run that stopped part-way (the model failed, a condition raised, a checkpoint could not be
  saved, or the program was stopped) continues from its last checkpoint; no draft already paid
  for is asked for again (`plans/10-agent.md`). It then shows what a fresh run shows from that
  point.
- A finished run is not run again: its saved email and score are printed, exit 0, or its saved
  failure when every draft was rejected, exit 1. A new attempt at the same inputs is a new run.
- A key with nothing saved under it is an error that names it, exit 2; no run is started.
  *(Superseded: it started a new run under that key and asked the questions.)*

**The program to the agent.** The command builds the handler as `test-model` does, hands
`writeEmail` (`plans/10-agent.md`) the inputs, the run's key and a listener for events, and
prints from the events and the result. It decides nothing about drafts, hints or retries.

## Tests

Files: `tests/cli/test-endpoint.test.ts`, `tests/cli/show-log.test.ts`, `tests/cli/usage.test.ts` and
`tests/cli/test-model.test.ts`, run with `vitest` (decided, plate 04). Each
starts the program from source, through `tsx`, as a real child process against a local HTTP
server, with the log folder set to a temporary one so no test writes into the real `logs/`.

- `test-endpoint <url> --body <json>` prints the status and the body the server sent, exit 0;
- against a server that always answers 503, it prints each attempt's outcome and exits 1;
- a body that is not JSON is refused with exit 2 and no request is made;
- an unknown command prints the usage line and exits 2;
- `show-log` prints the events of a request just made, in order, in readable form;
- `show-log` on a file that does not exist names the file and exits 1;
- with no arguments, answers typed on standard input are used for the URL and body;
- the path it prints is a log file that exists and holds this request.

**`write-email`** *(proposed)*. Written first, each run through the real command with
`tests/support/run-cli.ts`, against a local server speaking the provider's wire format
(`tests/support/openai-stream.ts`), the helper's stand-in of `plans/06-helper-stub.md` or a
local server for the helper, and the test database (`tests/support/database.ts`). No test calls
a live model or a helper off this machine.

`tests/cli/write-email.test.ts`:

- with all four options, standard output is exactly the email: the greeting, the body the
  local model sent, and the sign-off for the tone, with nothing else;
- standard error holds, in order: the run's key, the waiting line for the helper, the hints
  line, the draft's statuses, the alignment line, the key again and the log's path;
- no token of a draft appears on standard error;
- a helper that answers 503 on every attempt: standard output is empty; standard error says
  no email was written because the helper was unavailable, why, each attempt, the key and how
  to resume; no draft line appears and the model is never called; exit 1;
- a helper slower than its slow limit, then answering: the still-waiting line is shown before
  the hints line;
- a first draft that breaks a rule and a second that does not: standard error shows draft 1
  rejected with its issue and draft 2 passed; only the second is on standard output;
- every draft breaks a rule: standard output is empty, standard error shows the last draft
  labelled as rejected with its issues, exit 1;
- the model failing after its retries: standard output is empty, each attempt is shown, with
  the key and how to resume, exit 1;
- the model answering with no text: standard output is empty, one line says so, with the key
  and how to resume, and no stack trace, exit 1 (also in `tests/cli/email-outcome.test.ts`);
- a condition that raises: its name is shown, exit 1 *(as built, in
  `tests/cli/email-outcome.test.ts`, through the function the command calls on a failed run,
  since nothing outside the process can make a condition's code raise)*;
- the embedding call failing: the email is on standard output, the alignment line says why
  there is no score, exit 0;
- a database nothing answers at: says so, asks nothing, calls neither the helper nor the model,
  exit 1;
- with no key set: names the variable, calls nothing, exit 2;
- the run is stored under the key it printed, with its inputs and its email *(as built: with its
  inputs and as succeeded; the email is in the run's checkpoints, not in the `emails` table, whose
  `subject` column needs a value the email does not have)*.

`tests/cli/write-email-questions.test.ts`:

- with no options, the four questions are asked in the brief's order and words, on standard
  error, and the piped answers are used;
- with some options, only the missing questions are asked;
- an empty line and a line of only spaces are refused and the question is asked again;
- a tone of "formal" is refused, naming direct and warm, and the next line is taken; "Warm" is
  accepted as warm;
- input ending after two answers names the third question, calls nothing, exit 2;
- `--tone formal` and `--recipient ''` are refused with exit 2 and nothing asked.

*(Superseded: `tests/cli/write-email-resume.test.ts`, which held `write-email --resume`: a run
whose model failed resumed under its key, a finished run resumed, a run with every draft
rejected resumed, and an unknown key refused. The file is removed with the option; the same
cases for an email run are held by `tests/cli/resume.test.ts` and the end-to-end cases of
`plans/16-end-to-end-tests.md`.)* `tests/cli/write-email.test.ts` holds that `write-email --resume
<key>` is an option the command does not have: exit 2, naming it, no run created, nothing sent;
and that a run the model failed ends with `To resume it: npm run cli -- resume <key>`.
`tests/cli/usage.test.ts` holds that `help` lists `resume <run key>` and no `--resume`.

`tests/cli/usage.test.ts` changes: no command now runs `write-email` (shown by its first
question on standard error), `help` prints the usage and exits 0, and an unknown command still
exits 2.

## Rollout

1. The command, with its tests, in the project that plate 04 sets up.
2. Run by hand against the helper; the check is that what it prints matches the log.

**`write-email`** *(proposed)*. It cannot be built before the email graph of
`plans/10-agent.md` exists (its rollout step 5: hints, prompt, write).

3. The command on the graph's first steps: the options, the questions, the order of work, the
   split between standard output and standard error, the helper's waiting and hints lines, and
   the model's failure. The terminal module learns to write its questions to standard error
   and to tell ended input from an empty answer. Check: the first file of tests above.
4. The draft statuses and the rejected and raising paths, once the guards step is in the graph
   (`plans/10-agent.md` step 6, `plans/12-guards.md`).
5. Resuming an email run with `resume <key>`, once the checkpointer is attached (`plans/11-checkpointer.md`).
6. The alignment line, once the score is built (`plans/12-guards.md`, rollout step 4).
7. `README.md` changes in the same commit as step 3: "Run it" leads with `npm run cli` writing
   an email, with what the reader should see; the Commands table gains `write-email` and
   `help`; the sentence saying to run `npm run cli` with nothing after it to see the list moves
   to `help`; the sentence saying the command that writes the email is not built goes; "What
   you need" says the OpenAI key is needed to write an email, not for `test-model` only.
8. The owner runs it on the brief's two example inputs (row C32) and reads the whole record of
   one run, every prompt sent, before any batch (`AGENTS.md`, rule 9). No agent makes that call.

## Open in this plan

Nothing logged. The items marked *(proposed)* await sign-off, among them `write-email`'s name,
its options, the program with no command running it, and its exit codes.

## Decided

- 2026-12-23: When the helper is unavailable after the requester's retries, no email is
  written; the command reports the failure and exits non-zero. This replaces the decision that
  the email is written without hints.
- 2026-12-23: A resume asks the person for nothing, the model included: it asks the model the
  run first used, which the run's checkpoints hold.
- 2026-12-23: The one `resume` command resumes a run of the hello graph and of the email graph,
  through the same function.
- 2026-12-23: There is one resume. Every run, whichever graph ran it, is resumed by the one
  command `resume <run key> [--from <checkpoint id>]`, which goes through one function over
  LangGraph's checkpointer. With no checkpoint named it continues from the run's last
  checkpoint; an unknown run key or checkpoint id is an error naming it, exit 2, never a new
  run. No other command has a resume option of its own, so `write-email` has none; a second way
  to resume would be redundant.
- 2026-12-23: The command line has an email viewer: the person selects from the recorded
  prompts and is shown the body (`plans/13-email-viewer.md`). No `.eml` file is written.
- 2026-12-23: The command line lists a run's checkpoints by its idempotency key and resumes
  a run from a chosen checkpoint. When a run is done it shows the email, or lists the error,
  and offers to write the email as a `.eml` file. *(The `.eml` file is superseded: see the
  entry above.)*
- 2026-12-23: The command line gets a third command, `test-model [prompt]`, which sends a prompt through the agentic request handler and prints the request's events and the model's text as they arrive.
- 2026-12-23: A second command, `show-log [file]`, prints a log file in readable form through the log
  module's reader, today's file by default (OPEN-8). This replaces "one command".
- 2026-12-23: The questions are asked with Node's `readline`, as the brief suggests.
- 2026-12-23: The command line starts as one command, `test-endpoint`, which calls an endpoint and prints the
  response.

## Change log

- 2026-12-23: The issues of a rejected draft are shown with secret values removed, both on the
  status line of each rejected draft and under the last draft when every draft was rejected;
  they quote the model's sentences whole.
- 2026-12-24: Wording brought into line with the tool as built (`10e9c33`), with no change in behaviour: the tests section says no test calls a helper off this machine, in place of "the real helper".
- 2026-12-24: Marked as built on the owner's instruction. Checked: `src/cli.ts` lists `write-email` (run when no command is named), `test-endpoint`, `test-model`, `show-log` and `help`, and `tests/cli/` passes. Two things in the text are not built and stay as noted there: the named message when a checkpoint cannot be saved (OPEN-26), and rollout step 8, which is the owner's own run. Items marked proposed in this plate were built as written and stand as built.
- 2026-12-23: In the commit that adds this entry: every print of a model's text removes the
  program's secret values (`plans/03-request-log.md`, Decided, proposed): `test-model` as the text
  streams, `resume`, and the email and last rejected draft of `write-email`.
What changed in this plate or in the build of it, newest first.

- 2026-12-23: Clean-code fix, no change in behaviour (`a4f54b1`): `test-endpoint` recognises a
  failed request as the requester's `RequestFailure` and prints it, and rethrows anything else;
  `src/cli/attempts.ts` reads the attempts with the requester's `attemptsCarriedBy`.
- 2026-12-23: The commits of the entries below that name only their own commit: `--help`, `-h` and
  the line saying the stand-in is answering are `02eb6da`; the joining of the release line is
  `b86d87c`; the stand-in as the default helper and the line for an answer that cannot be read
  are `33600bd`; the reported helper failure with exit code 1 is `04c386e`.
- 2026-12-23: `--help` and `-h` print the usage and exit 0, as `help` does, in the commit that
  adds this entry (`src/cli.ts`; tests in `tests/cli/usage.test.ts`). Before, each was refused
  as an unknown command. `write-email` and `resume` say when the helper's stand-in is answering
  (`plans/06-helper-stub.md`).
- 2026-12-23: The release line (`release/2026-12-23-f104812`) joined this one, in the merge
  commit that adds this entry. `write-email` keeps its helper rules (a helper unavailable after
  its retries, or an answer that cannot be read, ends the run with no email and exit 1) and loses
  `--resume`, as the ruling on one resume requires; the failure table's helper row now names
  `resume <key>`. A run that failed because the helper was unavailable is resumed with
  `resume <key>`, which asks the helper again and writes the email once it answers
  (`tests/cli/resume.test.ts`). `resume` starts the program's own stand-in helper as
  `write-email` does (`plans/06-helper-stub.md`). `tests/cli/write-email.test.ts` now expects
  `To resume it: npm run cli -- resume <key>` in the helper's failure.
- 2026-12-23: In the commit that adds this entry: `write-email` and `test-endpoint` ask the
  program's own stand-in helper by default, on the scenario the flag names, else the one
  `HELPER_STUB` names, else `modelled` (`plans/06-helper-stub.md`, Decided); and a helper answer
  that cannot be read prints a first line of its own (the failure table above;
  `plans/10-agent.md`, Decided).
- 2026-12-23: `write-email` reports a helper that failed after its retries and exits 1, in the
  commit that adds this entry. `src/cli/email-outcome.ts` shows the failure (that the helper was
  unavailable, why, each attempt, how to resume); `src/cli/email-status.ts` lost the line that
  said the email is written from the description alone after a failure. The flow, the list of
  what the person sees, the table of failures and the tests above were changed to match. The
  exit code is 1, the code `src/cli/command.ts` gives to a command that was understood and did
  not succeed, as for a model that fails.
- 2026-12-23: The goal now names the three commands on recorded runs, `show-email` (ff2fb6e),
  `list-checkpoints` (ba39dfb) and `resume` (ba39dfb, then 4b71b8e for both graphs), which it had
  left out. Text only.
- 2026-12-23: `main` at `f104812` joined this line, in the merge commit that adds this entry. The
  answer with no text keeps its line, and like every other unfinished run it now says
  `To resume it: npm run cli -- resume <key>`: main's two tests that expected
  `write-email --resume <key>` in that line were changed to expect `resume <key>` and no
  `--resume` (`tests/cli/email-outcome.test.ts`, `tests/cli/write-email.test.ts`), and the table
  of failures names `resume <key>` in both its model rows.
- 2026-12-23: An answer from the model with no text ends `write-email` with a line for a person,
  in the commit that adds this entry (`src/cli/email-outcome.ts`,
  `tests/cli/write-email.test.ts`, `tests/cli/email-outcome.test.ts`): the model's name and
  that it answered with no text, how to resume, the key and the log, exit 1. Before it, the
  error was raised as the program's own and printed with a stack trace and no way to resume.
  The flow, the table of failures and the list of tests gained the case. The line shows no
  attempts, because that failure does not carry them (OPEN-16).
- 2026-12-23: Where this plate stands now that the email line is merged (`e41d42d`): `write-email`
  is built (`85f3d77`) and is what the program runs when no command is named. The older entries
  below that call it planned or not built describe the time before that commit. The goal's
  sentence on it changed to match. Still not built: a named message for a checkpoint that cannot
  be saved (OPEN-26), and a row for the email in `emails` (OPEN-47).
- 2026-12-23: `resume` driven end to end for both graphs, in ca80fc3
  (`tests/e2e/resume.e2e.test.ts`, `plans/16-end-to-end-tests.md`), including a run key and a
  checkpoint id that name nothing: exit 2, nothing sent, no run created.
- 2026-12-23: Built, in the commit that adds this entry: `write-email --resume` removed, as the
  Decided entry on the one resume requires. `src/cli/email-inputs.ts` no longer reads the
  option, so `write-email --resume <key>` is an unknown option, exit 2; `src/cli/write-email.ts`
  always starts a new run under a new key; `inputsSavedUnder` is gone from
  `src/agent/email-graph.ts`; a run that stopped prints `To resume it: npm run cli -- resume
  <key>` (`src/cli/email-outcome.ts`). `tests/cli/write-email-resume.test.ts` is removed.
- 2026-12-23: The line that built `write-email` (`build/email`, 62f4625) joined this one, in the
  merge commit that adds this entry. `write-email` and `resume` now show an email run the same
  way, through `src/cli/email-run.ts`: the email alone on standard output, the run's key, the
  status lines, the alignment score and the log's path on standard error; the run line is
  printed once the run is under way, so a mistake the person can put right is said alone. The
  model request handler is assembled in one place, `src/cli/model-handler.ts`, also for
  `src/cli/run-output.ts`. `show-email` asks its question on standard error, as `write-email`
  does. `write-email --resume` is still present in this commit and is removed in the next.
- 2026-12-23: Built, in 4b71b8e and 99994d4: `resume <run key> [--from <checkpoint id>]`
  (`src/cli/resume.ts`) continues from the run's last checkpoint when none is named, and opens
  the run with the graph its row names, so it resumes email-graph runs too, printed by
  `src/cli/email-run.ts` (the helper's and the guards' lines, never a draft's text, then the
  email, the drafts, the provider and the model). The printing round every run (the run line,
  the log path, the tally) moved to `src/cli/run-output.ts`; the run line is now printed only
  once the run is under way, so an unknown run key or checkpoint id, or a new run under a key
  already used, is said alone, with exit 2. `list-checkpoints` and `show-email` read email-graph
  runs with their own graph. Nothing of `write-email` built.
- 2026-12-23: The two lines of work joined, in the merge commit that adds this entry. The
  proposed `write-email` loses its own `--resume`: an email run is resumed with `resume <key>`,
  and a key no run has is an error, exit 2 (Decided, the newest entry). Nothing of `write-email`
  built.
- 2026-12-23: Built, in the commit that adds this entry: `list-checkpoints <run key>` and
  `resume <run key> --from <checkpoint id>` (`plans/11-checkpointer.md`); `test-model` loses
  `--resume`. A checkpoint id that names nothing ends with exit code 2, like a run key. The
  printing shared by `test-model` and `resume` is in `src/cli/hello-run.ts`.
- 2026-12-23: Built, in the commit that adds this entry: `show-email [run key]`, the email viewer of
  `plans/13-email-viewer.md`, its options read through `parsedArguments`. A run key no run has is a
  person's mistake and ends with exit code 2, for every command. Tests in `tests/cli/show-email.test.ts`.
- 2026-12-23: Checkpoint listing, resume from a checkpoint, and the email's showing and
  saving decided. Not built.
- 2026-12-23: `write-email` built on branch `build/write-email`, rollout steps 3 to 7 (85f3d77),
  with the graph's alignment score (5b6bf2c) and the guards' salutation condition (e58f8de):
  `src/cli/write-email.ts`, its options in `src/cli/email-inputs.ts`, its questions in
  `src/cli/email-questions.ts`, its status lines in `src/cli/email-status.ts`, its endings in
  `src/cli/email-outcome.ts`, and the handler's assembly shared with `test-model` in
  `src/cli/model-handler.ts`. `src/cli/ask.ts` writes questions to standard error and tells
  ended input from an empty answer. No command runs `write-email`; `help` prints the usage.
  `README.md` leads with it. Tests: `tests/cli/write-email.test.ts`,
  `tests/cli/write-email-questions.test.ts`, `tests/cli/write-email-resume.test.ts`,
  `tests/cli/email-outcome.test.ts`, and `tests/cli/usage.test.ts` changed; against
  `tests/support/openai-stand-in.ts`, a local helper and the test database. Departures, marked
  *(proposed)* above: the `writing` line from a graph event of its own, the attempt lines naming
  the service, the line ended after a piped answer, the raising condition tested in-process. Not
  built: a named message for a checkpoint that cannot be saved; the email as a row of `emails`.
  Rollout step 8, the owner's run on the brief's two examples, is not done: no live model was
  called.
- 2026-12-23: `write-email` planned, all of it proposed: the goal's "later plate" sentence
  replaced by the command's account; a second flow for it with its failure paths; its start,
  questions, output, failures and exit codes, resuming, tests and rollout. The program with no
  command is proposed to run it, with the usage moved to `help`. Nothing built.
- 2026-12-23: Built: `test-model` prints its run's key and stores the run in the database, and a
  database that cannot be made ready ends a command with its message and exit code 1 (`dbb4ed7`);
  `test-model` runs the agent's hello graph (`64799de`); and `--helper-stub` takes the scenario
  `modelled` (`742cfa6`, `plans/14-helper-mock.md`). The goal's line on `test-model` changed to match.
  The tests are in `tests/cli/` and pass. The command that asks the four questions is not built.
- 2026-12-23: Built (`660890c`): `test-endpoint` refuses a URL that carries a name and password, and
  `test-model` a malformed key, with exit code 2 and without repeating the value. `7211249` added the
  missing test that `show-log` refuses an option it does not have. The tests are in `tests/cli/` and pass.
- 2026-12-23: Built (`e41042d`): `show-log` refuses an option it does not have with exit code 2, like the
  other commands. This was checked by running it; no test covers it for `show-log`.
- 2026-12-23: Built (`2535d9e`): an option a command does not have is refused with exit code 2 and
  named, as this plate says (OPEN-15 resolved). `test-model` prints the log's path before the tally's
  figures. The tests run the program in an empty folder, without the developer's own settings, and
  cannot reach a real service by omission (`cdcd462`). All pass.
- 2026-12-23: The goal names all three commands and the tests' real files. All the listed tests exist
  and pass. An unknown option departs from the exit codes above (OPEN-15).
- 2026-12-23: Built (`60f0baa`): `test-model`, the `--helper-stub` flag read before the command, and commands handed the settings the program worked out.
- 2026-12-23: Built (`868a1b8`): `test-endpoint` and `show-log`, with their exit codes and questions.
- 2026-12-23: `show-log` added as a second command, in the goal, the flow and the tests (OPEN-8).
- 2026-12-23: From a consistency review: the log path comes from the logger and is printed only after a request; the project set-up left to plate 04; tests start the source through `tsx` with a temporary log folder; reasoning about avoiding a package removed.
- 2026-12-23: Tests are written with `vitest`; the command is shown for both start-ups of plate 04.
- 2026-12-23: Language set to TypeScript; test files renamed to `.ts`.
- 2026-12-23: Plate written.
