# Build plans — Index

One plate per feature. The owner decides; plates record those decisions. Each decision is logged
with its date in [Open questions](90-open-questions.md). Rules: `AGENTS.md`, rule 5. New plates
start from [the template](TEMPLATE.md).

| Plate | What it shows |
|---|---|
| [01 — Requester (DRAFT)](01-requester.md) | Making an HTTP request to a service that can be slow or fail: a time limit per attempt, retries with backoff, a failure budget, and what makes a repeat safe |
| [02 — Command line (DRAFT)](02-command-line.md) | The program a person runs; for now two commands: one calls an endpoint and prints the response, one prints a log readably |
| [03 — Request log (DRAFT)](03-request-log.md) | Durable log files with standard levels, holding every request, attempt and response |
| [04 — Groundwork (DRAFT)](04-groundwork.md) | The project itself, built first: TypeScript on Node.js, how it is run, type-checked, tested and linted, and how the key is read |
| [05 — Continuous integration (DRAFT)](05-continuous-integration.md) | The linter, the type check and the tests run on every push, with the result marked on the commit; and the push chain, one command from finished branches to a confirmed `main` |
