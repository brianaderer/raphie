# 90 — Open Questions

[← Index](00-index.md)

Every question is written in full: its plate, what happens today with a real case, each option
and its cost, and a recommendation (`AGENTS.md`, rules 1 and 5). The next ID is `OPEN-25`;
`OPEN-9` to `OPEN-23` are left for branches not yet merged.

| ID | Question | Raised on |
|---|---|---|
| OPEN-1 | The helper endpoint: what to do about it failing on every request today. The brief says it answers 503 "a small percentage of the time". Measured 2026-12-23 at about 13:35 Eastern: 20 valid requests, all answered 503: 14 in under half a second and 6 in 5 to 15 seconds. Most bodies said the service's own model call failed, because the model it asks for was retired on 2026-11-30; a few said only "API service temporarily unavailable". So as it stands the tool would never receive hints, and the part of the brief that is judged hardest (tailoring from the hints, and treating low and high confidence differently) could not be shown working against the real endpoint. The owner is handling this with the challenge's author. Until it changes, the hint handling is tested against a local server answering in the brief's shape. | 2026-12-23 |
| OPEN-24 | *(gap, not an owner call)* Plate 05: a branch whose worktree folder is gone is offered as ready to push. The plate says a branch is ready only when a worktree has it checked out with nothing uncommitted. `.claude/hooks/finished-branches.sh`, added in 964c2db, looks for uncommitted work by asking git inside the worktree's folder, and takes a failure of that question to mean there is none. A real case, reproduced 2026-12-23 in a throwaway repository: a branch with a half-finished file was held; its folder was then moved away without telling git, and the script printed the branch as `ready`, with git's error above it and exit 0. The owner would see a branch nobody is looking after gathered into a release and, if it passed the build and the review, pushed to `main`. One option is to hold such a branch with its own reason, "its worktree folder is missing", which costs a few lines and a test. The other is to stop the whole listing with an error, which is stricter but lets one stale folder block every push. Recommended: hold the branch and list the rest, because the other branches are unaffected. | 2026-12-23 |

## Resolved

Newest first. A ruling that answered no logged question has `—` for its ID.

| ID | Decision | Date |
|---|---|---|
| — | Plate 05: the push chain, typed by the owner, is one command from finished branches to a confirmed `main`: gather the finished branches, build and test, document and review once, push to `main`, watch the run on GitHub, confirm from a fresh clone. Typing it is the owner's word to push, for that run; started by an agent it reviews and records and never pushes. The existing skill is extended and no second one is made. | 2026-12-23 |
| — | Plate 05: the agent that pushes watches the workflow's run on that commit and acts on a red mark. | 2026-12-23 |
| OPEN-8 | Plates 02 and 03: the command line gets a second command, `show-log [file]`, which prints a log file in readable form. | 2026-12-23 |
| OPEN-7 | Plate 04: Node 24 or later is required, replacing 22.18 or later. The test tool does not support Node 23 or 25, and npm on Node 23 could not install the project's packages. | 2026-12-23 |
| — | Plates record decisions as plain sentences; conversation is not quoted in a plate or in this log. | 2026-12-23 |
| — | Plate 01: the default limit on one attempt is 20000 ms and the default total is 60000 ms, replacing 7 seconds and 20 seconds, because the helper was measured answering as late as 14.8 seconds. | 2026-12-23 |
| — | The gate before a push is git's own hook, `.githooks/pre-push`. The check that read each shell command inside an agent session is removed: two review rounds showed it could not be made complete. Plate 05's local checks run in that hook. | 2026-12-23 |
| — | Plate 01: the requester's limits (time per attempt, attempts, total time, first wait) are each settable by an environment variable, with a default. | 2026-12-23 |
| — | Plate 04: two start-ups are documented, one for developing and one for a live install, written in the groundwork plate first and moved to the README once settled. | 2026-12-23 |
| — | Every plate: packages are chosen as the best available for the job; avoiding a dependency is never counted in an option's favour. | 2026-12-23 |
| — | Plate 04: the test tool is `vitest`. | 2026-12-23 |
| OPEN-6 | Plate 05: the linter, type check and tests run on the laptop before a push leaves, in both existing checks *(superseded: in git's own hook, see above)*, and again on GitHub. | 2026-12-23 |
| OPEN-5 | Plate 04: all of TypeScript is used, enums included, so Node running `.ts` files directly is ruled out. Proposed on that basis, awaiting sign-off: `tsx` runs the source while developing, `vitest` and the compiler watch for changes, and a live install runs JavaScript compiled to `dist/`. | 2026-12-23 |
| OPEN-4 | Plate 03: log files live in `logs/` at the root of the clone, one file per day, never rotated, and git ignores the folder. | 2026-12-23 |
| OPEN-3 | Plate 01: the failure handling uses `cockatiel` round Node's built-in `fetch`. It models the per-attempt limit, the retries and the total budget as three layers, which `p-retry`, considered first, does not. | 2026-12-23 |
| — | Every plate ends with a change log, and the push chain keeps it up to date. | 2026-12-23 |
| — | Plate 05: continuous integration runs the linter and the tests on every push, planned before it is built. | 2026-12-23 |
| OPEN-5 (part) | Plate 04: Node 22.18 or later is required, lint and format are done by Biome, and the checks also run on GitHub. How the TypeScript is run stays open. | 2026-12-23 |
| OPEN-4 (part) | Plate 03: the logging package is `pino`, writing structured fields as JSON lines, and the log module also holds a reader that prints those lines in a form a person can read. Where the files live and how they are divided stays open. | 2026-12-23 |
| OPEN-2 | *(The total is superseded, see above.)* Plate 01: the failure budget is per request: at most 3 attempts and at most 20 seconds in all, waiting about 0.5 s then 1 s between attempts, with random spread. | 2026-12-23 |
| — | Plate 04: the language is TypeScript on Node.js, and the project's setup gets a plate of its own. | 2026-12-23 |
| — | The brief's direct instructions are checked on every push, by a reviewer of their own in the push chain. | 2026-12-23 |
| — | The first three plates are the requester, the command line and the request log, written before any code. | 2026-12-23 |
| — | *(Superseded, see above.)* Plate 01: an attempt that has no answer in 7 seconds is a failure. | 2026-12-23 |
| — | Plate 01: retries are asynchronous, wait with backoff and stop at a failure budget. | 2026-12-23 |
| — | Plate 02: the command line asks its questions with Node's `readline`, and starts as one command, `test-endpoint`. | 2026-12-23 |
| — | Plate 03: a logger module writing durable files, created when missing, with standard levels, recording every request, attempt and response. | 2026-12-23 |
| — | Every subagent runs on Opus 5.6 (`claude-opus-5-6`), set in its definition. | 2026-12-23 |
| — | The documentation-and-review chain runs once per push, over everything being pushed, not after every commit. | 2026-12-23 |
| — | The rule requiring approval before paid model spend is not carried into this repository. | 2026-12-23 |
| — | The clean-code review, the documentation chain and their hooks from the owner's earlier interview project are carried here, with the test-first rule stated for all code. | 2026-12-23 |
| — | Architecture is recorded as plates in `plans/`, the pattern used on the owner's other project. | 2026-12-23 |
| — | Agent rules, skills and subagents carried from the owner's other projects are rewritten for this repository, and only the ones the owner wrote. | 2026-12-23 |
