# 90 — Open Questions

[← Index](00-index.md)

Every question is written in full: its plate, what happens today with a real case, each option
and its cost, and a recommendation (`AGENTS.md`, rules 1 and 5). The next ID is `OPEN-39`;
`OPEN-9` to `OPEN-29` are left for branches not yet merged.

| ID | Question | Raised on |
|---|---|---|
| OPEN-13 | Plates 01 and 07 *(gap, not an owner call)*: when a model's answer breaks off part-way, the text that had arrived is not in the request log. Seen on 2026-12-23 with a local server that sent one piece of text and dropped the connection: the text was on the screen and nowhere in the log. The pieces are logged at `trace`, which the default level leaves out, and a broken attempt's entry holds only the error. Both plates, and `AGENTS.md`, rule 9, say the record is whole on every path, failures included. Introduced by `20b7ca7`. To fix: keep the text handed on during an attempt and put it in that attempt's entry when it breaks off. | 2026-12-23 |
| OPEN-16 | Plate 07 *(gap, not an owner call)*: the plate says a failed model request carries every attempt, and that an answer with no text is a failure. When the model answers with no text, the failure raised does not carry the attempts, so `test-model` prints one line and no attempt beneath it. Read in the code, `src/model/handler.ts`, from `99b197b`. The tally also counts that attempt as a success and no alert is raised. To fix: give that failure the attempts, and count an empty answer as a failed call. | 2026-12-23 |
| OPEN-18 | Plate 04 *(gap, not an owner call)*: `npm run dev` is to re-run the tests and the type check on every save. It runs the tests once, then stops both, after about 8 seconds. The test tool watches only when it is attached to a terminal, and `concurrently`, which starts the two side by side, does not attach it. Seen on 2026-12-23 in a terminal with a clean environment; `npx vitest` alone in the same terminal kept watching. Introduced by `010924e`. Until it is fixed, `README.md` gives the two watch commands to run in two terminals. To fix: tell the test tool to watch in the `dev` script (`vitest --watch`). | 2026-12-23 |
| OPEN-21 | Plate 03 *(gap, not an owner call)*: a secret can still reach the log in pieces or in another form. The plate says no secret reaches the log, whatever carried it. The log searches each finished line for the exact value of the OpenAI key, so it misses a key that no single line holds whole. Seen on 2026-12-23 with an invented key: written in two halves on two lines, both halves were in the file in clear, and written in base64, which anyone can turn back into the key, it was in the file too. The first case can arise when `LOG_LEVEL` is `trace`, because each piece of a model's answer is then a line of its own; the default level leaves those lines out, and the whole answer, logged with its attempt, is searched. It needs the model to repeat the key, which the program sends only as a header and never in the prompt, so it would take a person pasting the key into a prompt. Nothing in the program writes the key in another form today. Whoever can read the log file would see the key. Introduced by `660890c`, which made the search by value; before it, neither case was caught either. To fix the first: do not log the text of single pieces, only their length, since the whole answer is logged with its attempt; this needs OPEN-13 fixed first, or the text of an answer that breaks off would be nowhere. To fix the second: search for the base64 form of each secret as well; no search can cover every form. | 2026-12-23 |
| OPEN-36 | Plate 10: whether the prompt's `alert` segment keeps its name. It is decided that this segment holds the issues the guards pass back to the model after rejecting a draft. The tool already uses the word for something else: plate 08 is named Alerts, and it tells a person at the terminal when a call was slow or failed, through code and log events named for alerts. So today "alert" means two unrelated things, one a message to a person and one a part of the prompt, and a reader of the code or the log has to work out which. **Option A (recommended): rename the segment `issues`.** It is the word the guards plan already uses for what a condition reports, and the heading the model sees is already "Issues to fix". Its cost: the list of segment names changes from the one first given. **Option B: keep `alert`.** Nothing changes. Its cost: the same word for two things, in a codebase whose rules ask for one word per idea. Recommended A. | 2026-12-23 |

## Resolved

Newest first. A ruling that answered no logged question has `—` for its ID.

| ID | Decision | Date |
|---|---|---|
| OPEN-38 | Plate 15: the smoke and evaluation suite stays the project's own code, with every call through the request handler. Promptfoo is not used. | 2026-12-23 |
| OPEN-37 | Plates 15 and 12: the embedding model is `text-embedding-3-small`. | 2026-12-23 |
| — | Plates 07 and 15: the embedding model is added to the OpenAI provider's module as a model definition, and embedding requests go through the model handler, as every model call does. | 2026-12-23 |
| — | Plate 15: the tool needs an embedding model. The same model serves the smoke suite's scores and the alignment score returned with each email. | 2026-12-23 |
| — | Plates 12 and 15: the embedding check in the guards is a stub, and `README.md` says so. | 2026-12-23 |
| — | Plates 12 and 15: one way to check alignment, open to better, is alignment with the tone asked for and correlation between what went into the prompt and what came out. It is kept simple. | 2026-12-23 |
| — | Plates 12 and 15: the guards gain a quick embedding check of each finished email for alignment of tone and of content. Its score is returned with the email and does not gate: no email is rejected on it for now. This replaces, for this check only, the earlier statement that no guard asks a model. | 2026-12-23 |
| — | Plate 15: the aim is a full evaluation suite. | 2026-12-23 |
| — | Plate 15: if OpenAI offers an evaluation product or model for this, it is used as well. (OpenAI's product shut down on 2026-11-30; see OPEN-38.) | 2026-12-23 |
| — | Plate 15: the smoke suite runs the guards and every other known check the project has. | 2026-12-23 |
| — | Plate 15: suggestions that make the suite more accurate are welcome, each with its cost. | 2026-12-23 |
| — | Plate 15: the brief's two example emails are the samples. A similarity score is produced from embeddings of a generated email and the sample. | 2026-12-23 |
| — | Plate 15: there is a smoke suite: tests that run live model calls a set number of times over a set of cases and pin the results against known behaviour, with evaluations built on embeddings. | 2026-12-23 |
| — | Plate 10: the model writes no salutation. The greeting and the sign-off are added by the program, exactly as the brief's examples have them, with no subject line. | 2026-12-23 |
| OPEN-32 | Plate 10: the `alert` segment holds the issues the guards pass back. The rules a draft must never break are held in the `instruction` segment. | 2026-12-23 |
| OPEN-35 | Plate 10: the email follows the brief's wording of what Raphie offers, deflecting repetitive tickets included. | 2026-12-23 |
| OPEN-34 | Plate 10: an email quotes none of Raphie's published figures and names none of its customers. | 2026-12-23 |
| OPEN-33 | Plate 10: how the helper's confidence is handled is drawn from the variation in the brief's own examples, in three treatments: every hint as fact, the broad kind of company as likely, and the description alone with the background filling the gaps. The two lines, 0.7 and 0.4, are proposed. | 2026-12-23 |
| — | Plate 10: the background segment holds what is known about Raphie, from research into the company, and is used to fill the gaps where the helper's confidence is low. | 2026-12-23 |
| — | Plate 10: the graph is procedural. It handles a draft the guards rejected by way of the checkpoint, which is done by building the prompt from segments. | 2026-12-23 |
| — | Plate 10: the prompt is fully modular, in the segments identity, voice, tone, alert, instruction, company_info, background and turn_history. | 2026-12-23 |
| — | Plate 10: the agent has a tool module as a stub: tool calls are abstracted, and a segment of the prompt tells the model which tools are available and their definitions. The pipeline uses no tool for now. | 2026-12-23 |
| — | Plates 07 and 10: the prompts are optimized for caching, the caching decisions are documented in the agent module, and caching is a switch at the provider's level in the handler. | 2026-12-23 |
| — | Plate 12: the known prefixes are Mr., Mrs., Ms., Dr., Prof., Sr., Jr. and St., matched whatever their capitals. Sentence punctuation ends a sentence only when a space, a new line or the end of the draft follows it, and an empty line is not a sentence. | 2026-12-23 |
| — | Plate 12: a new line ends a sentence, as sentence punctuation does. Known prefixes such as "Mr." and "Dr." are exceptions: the full stop after one does not end a sentence. | 2026-12-23 |
| OPEN-31 | Plate 12: a word is a string broken by spaces, and a sentence is text with standard sentence punctuation at its end. | 2026-12-23 |
| OPEN-30 | Plates 10 and 12: at most three drafts of an email are written, the first and two rewrites, and the number is set by an environment variable. | 2026-12-23 |
| — | Plates 10 and 12: the guards only report failures. Handling a failure is the agentic system's work, done step by step there, and is scoped as the next step. | 2026-12-23 |
| — | Plate 12: while a draft is written and checked the person is shown the guards' status, and the text is shown once, when the guards pass. `docs/architecture/events.md` is edited to list the guards' events. | 2026-12-23 |
| — | Plate 12: the guards package is a wrapper around executable code, one script per condition, and the conditions are the ones the brief lists. It takes the streamed model output as its input and emits events of its own for its status: streaming, checking, then reject or pass; the events page is updated with them. | 2026-12-23 |
| — | Plate 12: checking begins when streaming completes, and each condition is run with async/await. When every condition passes, the text is rendered. A failure is checkpointed and returned to the agent with a prompt addendum showing the streamed response and the issues, and asking the model to fix them and stream again. | 2026-12-23 |
| OPEN-24 | *(gap, not an owner call)* Plate 05: a branch whose worktree folder is gone is held, with the reason that git cannot read its worktree, and the other branches are still listed. Before 1c90ac4, `.claude/hooks/finished-branches.sh` offered such a branch as ready to push. | 2026-12-23 |
| — | Plate 05: the push chain, typed by the owner, is one command from finished branches to a confirmed `main`: gather the finished branches, build and test, document and review once, push to `main`, watch the run on GitHub, confirm from a fresh clone. Typing it is the owner's word to push, for that run; started by an agent it reviews and records and never pushes. The existing skill is extended and no second one is made. | 2026-12-23 |
| — | Plate 05: the agent that pushes watches the workflow's run on that commit and acts on a red mark. | 2026-12-23 |
| OPEN-12 | Plates 01 and 07: one time limit covers a whole attempt, a streamed answer included, and its default stays 20 seconds. | 2026-12-23 |
| OPEN-19 | Plate 03: the readable log shows basic metadata. The complete record of every call and response is kept in Postgres under the run's key. | 2026-12-23 |
| — | Plates 09 and 11: everything is recorded and keyed to the run's idempotency key: every call, every response, every checkpoint, whole. Each carries its time as UTC to the millisecond, so an evaluation can rebuild turn times exactly and a run can be paused, resumed and evaluated at will. | 2026-12-23 |
| — | Plate 03: secrets are kept out of the log by searching each finished line for the real values of the program's own secrets; the search by field name stays as a second guard for secrets that are not ours. | 2026-12-23 |
| OPEN-20 | Plates 01, 07 and 08 *(gap)*: when OpenAI ended an answer early, the message said "status undefined" and the alert gave no reason. Fixed in `e41042d`: the service's reason is in the failure's message and in the alert. | 2026-12-23 |
| OPEN-10 | Plate 09: Postgres is run by the `embedded-postgres` package for now: fetched by `npm install`, started and stopped by the tool. It is a stand-in to be replaced for production, and the `README.md` says so. Docker is not used: the tool is not production-ready, and a container makes data harder to get in and out. | 2026-12-23 |
| OPEN-14 | Plates 03 and 08 *(gap)*: an alert's own time was written to the log as `{}`. Fixed in `2535d9e`: only plain records are rebuilt when secrets are hidden, so a date is logged as its ISO time. | 2026-12-23 |
| OPEN-15 | Plate 02 *(gap)*: an option a command does not have gave a stack trace and exit code 1. Fixed in `2535d9e`: it is a usage error, exit code 2, naming the option. | 2026-12-23 |
| OPEN-17 | Plates 05 and 06 *(gap)*: one test drew real random delays and could time out. Fixed in `2535d9e`: the flag's parsing is tested without a process and without chance, and the test is gone. | 2026-12-23 |
| — | Plate 07: a test never calls a live model. A call a test needs is recorded and the recording is played back in test runs; recordings can be re-made, and replayed by hand from the command line against live models in chosen numbers and configurations to test repeatability. | 2026-12-23 |
| — | Plate 09: the data model is declared with `drizzle-orm`, migrations are managed by `drizzle-kit`, and the first migration includes the data model for the email. | 2026-12-23 |
| OPEN-11 | Plates 07 and 10: every call to a language model goes through the agentic request handler. This is an invariant: it is what puts every call in the log, the tally and before the alerter, so anything that goes wrong is fully visible. A graph step reaches the model through a chat model of our own, written to LangChain's interface, that hands each call to the handler; LangChain's own OpenAI chat model is not used. | 2026-12-23 |
| — | Plate 12: there will be a guards module, not built yet, hooking in at the checkpointer. | 2026-12-23 |
| — | Plate 11: a checkpointer built on the database uses the idempotency key to checkpoint a request for its whole lifecycle, to support evals and resuming. | 2026-12-23 |
| — | Plates 10 and 02: the agent module is built on LangGraph and LangChain; for now it is a stub making one hello-world model call, and `test-model` is re-hooked to it. | 2026-12-23 |
| — | Plate 09: the tool gets a Postgres database, started by the start-up scripts, to store and key API responses, record the start of the model pipeline, and hold checkpoints. | 2026-12-23 |
| — | Plate 07: prompts are structured to support caching: what is fixed comes first and what varies comes last. | 2026-12-23 |
| — | Plates 01 and 07: the requester emits typed events for a request's status, and when a model replies the same stream carries its tokens, up to the command line. The event types are one shared module. | 2026-12-23 |
| OPEN-9 | Plates 01 and 07: the provider calls through the `openai` package with the package's retries off, and the requester's limits and retries wrap that call. The handler selects a provider, whose limits and call are handed to the requester, and the requester does the whole request. | 2026-12-23 |
| — | Plate 06: the stand-in is started by a flag on the command and the helper's address is the environment variable `HELPER_URL`, replacing one variable doing both. The rest of the plate is agreed: a real local server, four scenarios, and a table of answers with low confidence for an unknown name. | 2026-12-23 |
| — | Plate 08: the alerter is a module of its own, shared between services. For now it prints at the command line, for a model request that takes over 5 seconds or fails; the 5 seconds is an environment variable. | 2026-12-23 |
| — | Plates 01 and 07: the limits for a model request are environment variables, and the requester takes limits with a request, which replace the environment's for that request. They, and the alert duration, are set in each provider's module. | 2026-12-23 |
| — | Plate 07: model requests go through a handler that wraps the requester and names the provider and model. A provider is a module handed to the handler, with its list of models; one provider and one model for now. Speed and failures are counted per provider and model in a logger of their own that the handler reads. Rotating models or providers on those figures is prepared for and not switched on. | 2026-12-23 |
| OPEN-1 | Plate 06: the owner reports the helper's outage to the challenge's authors, with the record in `docs/helper-endpoint-outage.md`. The build proceeds against a stand-in for the endpoint, switched on by an environment variable. | 2026-12-23 |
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
