# 02 — Command line (DRAFT)

[← Index](00-index.md) · [01 Requester](01-requester.md) · [03 Request log](03-request-log.md) · [04 Groundwork](04-groundwork.md) · [Open questions](90-open-questions.md)

## Goal

The program a person runs. For now it has three commands: `test-endpoint`, which calls an endpoint
through the requester of plate 01 and prints what came back; `test-model`, which sends a prompt
through the handler of plate 07; and `show-log`, which prints a log file in readable form through
the reader of plate 03.

It is stubbed in now, ahead of the email itself, with those commands.

`test-endpoint` exists to drive the requester and the log by hand against a real service before
anything is built on them. The four questions of the brief (recipient, company, description,
tone) are a later plate; this one leaves room for them and does not design them.

## Flow

```mermaid
flowchart TD
  A[person runs the program] --> B{which command}
  B -- "test-endpoint" --> C{were a URL and a body given as arguments?}
  B -- "show-log" --> S{does the log file exist?}
  S -- "no" --> S2[say which file was looked for, exit 1]
  S -- "yes" --> S3[print each line through the reader, exit 0]
  B -- "none, or unknown" --> U[print the usage line, exit 2]
  C -- "no" --> Q[ask for them with readline] --> D
  C -- "yes" --> D{is the body valid JSON?}
  D -- "no" --> U2[say what is wrong with it, exit 2]
  D -- "yes" --> E[requester, plate 01]
  E -- "response" --> P[print status, time taken, attempts, and the body; exit 0]
  E -- "failed" --> X[print the kind of failure and each attempt's outcome; exit 1]
  P --> L[print the path of the log file]
  X --> L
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

## Rollout

1. The command, with its tests, in the project that plate 04 sets up.
2. Run by hand against the helper; the check is that what it prints matches the log.

## Open in this plan

Nothing logged. The items marked *(proposed)* await sign-off.

## Decided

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

What changed in this plate or in the build of it, newest first.

- 2026-12-23: Built, in the commit that adds this entry: `list-checkpoints <run key>` and
  `resume <run key> --from <checkpoint id>` (`plans/11-checkpointer.md`); `test-model` loses
  `--resume`. A checkpoint id that names nothing ends with exit code 2, like a run key. The
  printing shared by `test-model` and `resume` is in `src/cli/hello-run.ts`.
- 2026-12-23: Built, in the commit that adds this entry: `show-email [run key]`, the email viewer of
  `plans/13-email-viewer.md`, its options read through `parsedArguments`. A run key no run has is a
  person's mistake and ends with exit code 2, for every command. Tests in `tests/cli/show-email.test.ts`.
- 2026-12-23: Checkpoint listing, resume from a checkpoint, and the email's showing and
  saving decided. Not built.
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
