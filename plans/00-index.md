# Build plans — Index

One plate per feature. The owner decides; plates record those decisions. Each decision is logged
with its date in [Open questions](90-open-questions.md). Rules: `AGENTS.md`, rule 5. New plates
start from [the template](TEMPLATE.md).

The first product code reached this branch as one commit, 3cb9e7c, made from a series of smaller
ones. Change logs and the decision log still name some of those smaller commits. They are not in
this branch's history, so `git show` does not find them in a fresh clone; what they built is in
3cb9e7c.

| Plate | What it shows |
|---|---|
| [01 — Requester (DRAFT)](01-requester.md) | Making an HTTP request to a service that can be slow or fail: a time limit per attempt, retries with backoff, a failure budget, and what makes a repeat safe |
| [02 — Command line (DRAFT)](02-command-line.md) | The program a person runs: `write-email`, which runs when no command is named; three that exercise its parts (one calls an endpoint and prints the response, one sends a prompt to the model, one prints a log readably); two that read a recorded run (`show-email`, `list-checkpoints`); `write-email` asks the brief's four questions, shows the helper's wait and each draft's status and prints the email alone on standard output; and the one `resume`, which continues any run by its key from a checkpoint |
| [03 — Request log (DRAFT)](03-request-log.md) | Durable log files with standard levels, holding every request, attempt and response |
| [04 — Groundwork (DRAFT)](04-groundwork.md) | The project itself, built first: TypeScript on Node.js, how it is run, type-checked, tested and linted, and how the key is read |
| [05 — Continuous integration (DRAFT)](05-continuous-integration.md) | The linter, the type check and the tests run on every push, with the result marked on the commit; and the push chain, one command from the branches marked ready to a confirmed `main` |
| [06 — Helper stub (DRAFT)](06-helper-stub.md) | A stand-in for the helper endpoint on the developer's machine, which is the helper the tool asks by default; the scenario it plays is named by a flag or an environment variable, and a person may set a helper address of their own |
| [07 — Agentic request handler (DRAFT)](07-agentic-request-handler.md) | Asking a language model through the requester: providers as modules with their model lists, a tally of speed and failures per model, and the place a later choice between models goes |
| [08 — Alerts (DRAFT)](08-alerts.md) | One shared module that tells a person at once when a call was slow or failed; for now it prints at the terminal |
| [09 — Database (DRAFT)](09-database.md) | A Postgres started with the tool: API responses stored under a key, the record of each pipeline run, and the home of the checkpoints |
| [10 — Agent (DRAFT)](10-agent.md) | The model pipeline as a procedural LangGraph graph: the hello step first, then the email graph, its prompt built from named segments and arranged for caching, the return of a rejected draft, and a stub for tools |
| [11 — Checkpointer (DRAFT)](11-checkpointer.md) | Each run saved after every step under its idempotency key, for resuming and for evals; where the guards hook in |
| [12 — Guards (DRAFT)](12-guards.md) | The brief's six rules for the email, each a script run on every draft once it has streamed; a draft that breaks one is saved and returned to the model to fix; an embedding check of the finished email for alignment, returned with it and rejecting nothing (a stub) |
| [13 — Email viewer (DRAFT)](13-email-viewer.md) | At the command line, pick one of the recorded prompts and see the body of the email it produced |
| [14 — Helper mock (DRAFT)](14-helper-mock.md) | A mock of the helper endpoint that asks a model, reverse engineered from the brief and the measurements in `docs/helper-endpoint-outage.md`: hints for any company, a 503 by chance, a response time that varies; with its prompt and that prompt's review |
| [15 — Smoke and evaluation suite (DRAFT)](15-smoke-and-evals.md) | Live runs of the email pipeline, a set number of times over a set of cases, scored with embeddings against the brief's two examples and pinned against a baseline; every guard and content check run on each email; never part of `npm test` |
| [16 — End-to-end tests (DRAFT)](16-end-to-end-tests.md) | The command that writes an email, run as its own process through the real graph, guards, database and checkpointer, on three paths: hot against the real models by hand, cold against recordings of them in CI, and record, a hot run that rewrites the recordings; with cases for the one resume |
| [17 — Moving further onto LangGraph (DRAFT, stub)](17-moving-further-onto-langgraph.md) | What our own code and tables hold beside LangGraph today, the intent to move onto LangGraph's own facilities as the system grows, and its first candidate; left open, nothing built |
