# Architecture

How the code in this repository is actually built, one document per module (`AGENTS.md`, rule 12).
These documents describe what is. What the owner decided should be built is in `plans/`; where
the two disagree, the difference is logged in `plans/90-open-questions.md`.

## The tool

TypeScript on Node.js, in `src/`. The parts that make requests, record them and report on them are
built, and so are the graph that writes an email and `write-email`, the command that runs it.

| Module | Document | What it does |
|---|---|---|
| `src/cli.ts`, `src/cli/` | [cli.md](cli.md) | The program a person runs, and its commands |
| `src/config/` | [config.md](config.md) | Reads every setting, gives defaults and refuses bad values |
| `src/requester/` | [requester.md](requester.md) | Makes one request with time limits, retries and a total budget |
| `src/agent/` | [agent.md](agent.md) | Runs the model pipeline as LangGraph graphs: the email graph, from four inputs to a checked email, the one-step hello graph that `test-model` runs, and the helper mock's one-step company analysis; and the one resume, `resumeRun` (`src/agent/resume.ts`), a thin layer over LangGraph's checkpointer through which every run of either pipeline graph is continued from a checkpoint |
| `src/model/` | [model.md](model.md) | Asks a language model for text or for vectors through the requester, and counts how each model does |
| `src/guards/` | [guards.md](guards.md) | Checks a model's draft against the brief's six rules for the email and reports every issue; a step of the email graph |
| `src/evals/` | [evals.md](evals.md) | The smoke suite (`npm run smoke`, `npm run smoke:compare`), and the arithmetic of its scores: the shares and spread over repeated runs |
| `src/similarity/` | [similarity.md](similarity.md) | The cosine similarity of two vectors, for the guards' alignment score and the smoke suite's scores |
| `src/text/` | [text.md](text.md) | The one definition of a word, for the guards, the greeting and a stored email's word count |
| `src/failures/` | [failures.md](failures.md) | Raises a failure and the failure to record it together, the first one first |
| `src/events/` | [events.md](events.md) | The shared names and types of what happens to a request |
| `src/logger/` | [logger.md](logger.md) | Writes the durable request log, and renders it for a person |
| `src/alerts/` | [alerts.md](alerts.md) | Tells a person at once that a call failed or was slow |
| `src/helper/` | [helper.md](helper.md) | Asks the go-to-market helper for its hints about a company, through the requester |
| `src/helper-stub/` | [helper-stub.md](helper-stub.md) | Answers in place of the go-to-market helper, on this machine |
| `src/helper-mock/` | [helper-mock.md](helper-mock.md) | Answers in place of the helper, for testing: a real model makes up the hints for any company, and the confidence is drawn at random |
| `src/helper-stand-in/` | [helper-stand-in.md](helper-stand-in.md) | Starts what answers for the helper on this machine, the stub or the mock, in a named scenario |
| `src/database/` | [database.md](database.md) | Brings up Postgres, keeps its tables up to date, and records each pipeline run and its responses |

How a model request passes through them:

```mermaid
flowchart LR
  C[cli: test-model] --> G[agent: hello graph] --> H[model: handler]
  CW[cli: write-email] --> E[agent: email graph] --> H
  RS[cli: resume] --> RR[agent: resumeRun] --> G
  RR --> E
  E --> HC[helper client] --> R
  E --> GU[guards]
  E --> D
  G --> D[(database)]
  H --> R[requester]
  R --> O[model: OpenAI provider] --> A[(OpenAI)]
  R -- events --> H
  H -- events --> C
  R --> L[(logger: request log)]
  H --> T[(model: tally)]
  H --> W[alerts]
```

`test-endpoint` is shorter: the command calls the requester, which sends the HTTP request itself.
In the stand-in's `modelled` scenario, the default, the helper it calls is the helper mock, which asks the model through
the company analysis graph and the same handler:

```mermaid
flowchart LR
  E[cli: test-endpoint] --> R1[requester] --> S[helper-stub: server]
  S --> M[helper-mock] --> G[agent: company analysis] --> H[model: handler] --> O[(OpenAI)]
```

Tests are in `tests/<module>/` and run with `npm test`. `tests/support/` holds what they share: local
HTTP servers, the shape of an OpenAI stream and of an OpenAI embeddings answer, a way to run the program as a child process, temporary
folders, an alert channel that keeps what it is given, helpers that read a log file's lines and
catch the error a promise rejects with, and the tests' own Postgres. That Postgres is started once
before the tests run (`tests/support/database-cluster.ts`, named in `vitest.config.ts`), in a
temporary folder on a free port, and each test file makes a database of its own in it
(`tests/support/database.ts`). A helper that two test files need goes there.
`tests/groundwork/` tests the scripts in `package.json` and the bringing up of the tool's own Postgres.
`tests/e2e/` holds the end-to-end tests,
which run the program against the real model or recordings of it ([e2e.md](e2e.md)); their runs
are collected by `vitest.e2e.config.ts`, not by `npm test`. `npm run check` runs the linter, the
type check, the tests, the end-to-end tests from their recordings, and the build.

## The agent tooling

Shell and Python that enforce the agent rules.

| Module | Document | What it does |
|---|---|---|
| Push checks | [push-checks.md](push-checks.md) | Through git's own pre-push hook, refuses a push that holds code which has not been documented and reviewed, or that comes from a project whose own checks fail; tells a new agent session when that hook is not turned on or cannot run; lets an agent mark its finished branch as ready once the project's own checks pass on it; and gives the push chain its list of branches ready to gather, its worktree, its landing step and its record of what was reviewed. The same project checks run again on GitHub |
| Reply check | [reply-check.md](reply-check.md) | Reads each reply an agent is about to end on and sends it back for a rewrite when it breaks the rules for writing to the owner |
| Session digest | [session-digest.md](session-digest.md) | Turns the transcripts of other agent sessions into short text files a new session can read |

`tests/run-all.sh` runs the tests of these three modules, prints a `==` line naming each test file
before its output, and exits 1 if any of them fails.

Each document has the same sections: Purpose, Public interface, How it works, Uses, Used by,
Configuration and data.

The skills in `.claude/skills/`, the subagent definitions in `.claude/agents/` and `AGENTS.md`
are documentation themselves and have no module document. Where a skill calls a script, the
script's module lists the skill under **Used by**.
