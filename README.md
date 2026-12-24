# raphie

A command-line tool that writes one cold outreach email at a time, from Raphie to a company that
might benefit from customer service automation. It is a solution to Raphie's code challenge; the
brief is kept word for word in `docs/challenge-brief.md`.

**Where it stands:** the parts that make requests, record them and report on them are built and can
be run by hand: a command that calls an endpoint, a command that sends a prompt to the model, and a
command that shows the log. The command that asks the four questions and writes the email is not
built yet. The steps below run what exists.

## Getting started

### What you need

- `git`.
- **Node.js 24, or 26 or later**, which brings `npm`. Check with `node --version`; it should print a
  version that starts with `v24`, or with `v26` or higher. Get it from https://nodejs.org, or run `nvm install` in the clone if you use `nvm`. The
  test tool does not support Node 23 or 25.
- An OpenAI API key, for `test-model` and for the `modelled` stand-in of the helper. Everything else
  runs without one.

You do not need to install or start a database: `npm ci` brings a Postgres with it, and the tool
starts it when a command needs it.

### 1. Get the code and install

```bash
git clone https://github.com/brianaderer/raphie.git
cd raphie
npm ci
```

`npm ci` installs the exact versions this project names. Among them is a real Postgres, for the
tool's database (see [The database](#the-database)), so the first install downloads more than
usual: about 133 MB on a Mac with Apple silicon, which unpacks to about 350 MB, or about 24 MB on
Linux on x64. With the other packages, the install takes about 675 MB on that Mac, so have about
1 GB of disk space free. It prints a line such as `added 148 packages, and audited 149 packages in 4s`; the
numbers can differ between machines. It then reports `4 moderate severity vulnerabilities`: they
are in an old copy of `esbuild` inside `drizzle-kit`, the tool that writes database migrations
while developing, and none is in what the program runs. Do not run the `npm audit fix --force` it
suggests, which would install a far older `drizzle-kit`. If it warns `EBADENGINE`, your Node
version is wrong.

### 2. Make your settings file

```bash
cp .env.example .env
```

This prints nothing. To use the model, open `.env` and put your key after `OPENAI_API_KEY=`; keys come
from https://platform.openai.com/api-keys. Everything else in the file is optional. Git ignores
`.env`. All the settings are explained under [Settings](#settings).

### 3. Run it

This calls a stand-in for the go-to-market helper, on your own machine, so it needs no network and no
key:

```bash
npm run cli -- --helper-stub high-confidence test-endpoint --body '{"name":"Big Bet Sports"}'
```

It first asks for a URL and offers the stand-in's address in square brackets. **Press Return** to
accept it. You should then see this, with your own port, time and path:

```
The helper's stand-in is answering, playing "high-confidence".
Sending POST http://127.0.0.1:50839/company-analysis ...
Status: 200
Attempts: 1
Time in attempts: 15 ms
{
  "vertical": "igaming",
  "companyType": "operator",
  "operatingRegions": [
    "US"
  ],
  "supportMotion": "high_volume",
  "isCryptoRelated": false,
  "kycAmlIntensity": "high",
  "confidence": 0.85
}
Log: /path/to/raphie/logs/2026-12-23.log
```

Now read the record of that request:

```bash
npm run cli -- show-log
```

It prints each event of the request, starting with a line like
`2026-12-23 20:36:38.661Z  INFO   request started  [815d72bd]` and ending with `request succeeded`.
Times are UTC, and so is the date in the file's name.

### 4. Ask the model something

This needs the key from step 2, uses the network, and is charged to your OpenAI account:

```bash
npm run cli -- test-model "Say hello in one sentence."
```

You should see `Run: ` and the run's key, then lines starting with `·` as the request is made, the
model's answer as it is written, and then the provider, the model, the number of attempts, the log's
path and a line of figures starting `Tally`. The run, and every attempt with what was sent, what came
back and when, are stored in the database. The first time, the tool also sets up its own Postgres in
`data/postgres`, which takes a few seconds more; what Postgres prints goes to `logs/database.log`.
Without a key it prints `OPENAI_API_KEY is not set. Put it in .env (see .env.example).` and stops
before any database is started.
If it prints `OPENAI_API_KEY is not in a form that can be used`, the key was not copied cleanly: see
[Settings](#settings).

### 5. Run the compiled copy

The steps above run the TypeScript source. To compile it to JavaScript and run that instead, as a live
install would:

```bash
npm run build
npm start -- --helper-stub high-confidence test-endpoint --body '{"name":"Big Bet Sports"}'
```

The build prints only the command it runs. The second command asks for the URL and answers as in
step 3. `npm start` takes the same commands as `npm run cli`, and compiles again by itself when the
source is newer.

## Commands

Run `npm run cli` with nothing after it to see this list.

| Command | What it does |
|---|---|
| `test-endpoint [url] [--body '<json>']` | Sends the body to the URL as a POST and prints the answer and the attempts it took. Asks for whichever is missing; Return takes the default shown. |
| `test-model [prompt] [--instructions '<text>']` | Runs the agent's one-step stub graph, which sends the prompt to the model through the request handler; prints the answer as it arrives, and stores the run in the database. |
| `show-log [file]` | Prints a log file in readable form: today's, unless you name one. |

A command ends with exit code 0 when it worked, 1 when what it tried failed or the database it needs
could not be made ready, and 2 when it was typed
wrong or a setting is wrong or missing.

**The helper's stand-in.** Put `--helper-stub <scenario>` before the command to have a small server on
your machine answer in place of the real helper for that run:

| Scenario | What it does |
|---|---|
| `as-specified` | What the brief describes: mostly quick, about one in ten a 503, about one in ten slow (3 to 8 seconds). Used when no scenario is named. |
| `always-unavailable` | Always a 503, so you can watch the retries fail. |
| `high-confidence` | Always answers, with `confidence` 0.85. |
| `low-confidence` | Always answers, with `confidence` 0.15. |
| `modelled` | The helper mock: a real model makes up plausible hints for any company, for testing, and the `confidence` is drawn at random. Needs `OPENAI_API_KEY`, makes one real model call per helper request, and is charged to your OpenAI account. See below. |

The first four have no model: they know the three companies the brief names and answer every other
name the same way, so they are what the tests use. `modelled` is for trying the tool on any company
while the real helper is down:

```bash
npm run cli -- --helper-stub modelled test-endpoint --body '{"name":"Big Bet Sports"}'
```

Press Return at the URL question, as in step 3. After a few seconds you should see `Status: 200` and
the seven hints. The hints are made up, for testing: the model gives a plausible answer for every
field, whether or not it knows the company, and never answers `unknown`. The `confidence` is not the
model's; it is drawn at random, evenly between 0 and 1, to two decimal places, so any company's name
can land on either side of the confidence line. Run the command again to see the other side. Two
requests for the same company are two model calls, and may get different hints as well as a
different confidence.

It behaves as the real helper was seen to: about 6 requests in 100 get a 503 at once, with no model
call, which `test-endpoint` retries; about 24 in 100 are held back, so the answer comes no sooner than
5.7 to 14.9 seconds after the request (a floor, not added to the model's own time); a body with a
`description` and no `name` is accepted. When the model fails, the answer is a 503 whose message
begins `LLM API request failed:`; when its answer is not the six facts it is asked for, a 503 that
says so. Every
model call is in the request log whole. Without `OPENAI_API_KEY` the program stops at once with exit
code 2 and `OPENAI_API_KEY is not set.`

Without the flag, `test-endpoint` offers the real helper. On 2026-12-23 that answered 503 to every
valid request (`docs/helper-endpoint-outage.md`). While it does, the command tries up to three times,
prints `No usable answer after 3 attempt(s)` with each attempt, and ends with exit code 1.

## The database

The tool keeps a Postgres database: what it reads back about a run of the model pipeline, and
the responses outside services gave it. Today only `test-model` uses it, for its run and the
model's answers. The request log stays the full account for a person to read.

**For now, the tool runs Postgres itself, as a stand-in.** `npm ci` installs real Postgres
binaries through the `embedded-postgres` package; the tool starts them when it needs the
database and stops them when it exits. The data is kept in `data/postgres` inside the clone,
which git ignores, and stays from one run to the next; the server listens only on `127.0.0.1`,
port `54329`. This is not how it would run in production: there the tool would be given the
address of a managed Postgres in `DATABASE_URL`, and would start nothing. Run one `test-model` at
a time: a second one started meanwhile shares the first one's Postgres, and cannot store its run once
the first ends and stops it (OPEN-44 in `plans/90-open-questions.md`). Docker is not used:
the tool is not production-ready, and a container makes the data harder to get in and out.

The tables are declared in `src/database/schema.ts`. After changing that file, run
`npm run database:migration`, which writes the change as a new numbered SQL file in
`migrations/`; commit it with the change. Migrations are applied by themselves when the database
is opened.

## Settings

Set these in `.env`, or in front of a command for one run (`LOG_LEVEL=trace npm run cli -- ...`),
which wins over the file. All but the key are optional. Limits are whole numbers above zero; a limit
that you uncomment must be given a value.

| Setting | Unset | What it does |
|---|---|---|
| `OPENAI_API_KEY` | no model requests | Your OpenAI key |
| `HELPER_URL` | the endpoint in the brief | Where the go-to-market helper is |
| `HELPER_ATTEMPT_TIMEOUT_MS` | `20000` | How long one attempt may take, in milliseconds |
| `HELPER_MAX_ATTEMPTS` | `3` | How many attempts one request may make |
| `HELPER_TOTAL_BUDGET_MS` | `60000` | How long one request may take in all |
| `HELPER_FIRST_BACKOFF_MS` | `500` | The first wait between attempts, which then doubles |
| `LOG_DIRECTORY` | `logs` | The folder for the logs |
| `LOG_LEVEL` | `debug` | The least level written: `trace`, `debug`, `info`, `warn`, `error` or `fatal` |
| `OPENAI_ATTEMPT_TIMEOUT_MS`, `OPENAI_MAX_ATTEMPTS`, `OPENAI_TOTAL_BUDGET_MS`, `OPENAI_FIRST_BACKOFF_MS` | the matching `HELPER_` limit | The same four limits, for requests to OpenAI |
| `OPENAI_SLOW_ALERT_MS` | `5000` | An attempt on the model that takes longer than this prints an alert |
| `OPENAI_BASE_URL` | OpenAI's own address | Where OpenAI's API is, for a proxy |
| `HELPER_MOCK_SHORTEST_HOLD_MS`, `HELPER_MOCK_LONGEST_HOLD_MS` | `5700`, `14900` | Under `--helper-stub modelled`, the shortest and longest time a held answer is held, from the request's arrival |
| `DATABASE_URL` | the tool's own Postgres | The address of a Postgres run elsewhere. When it is set, the tool starts none of its own. |
| `DATABASE_DIRECTORY` | `data/postgres` | Where the tool's own Postgres keeps its data |
| `DATABASE_PORT` | `54329` | The port the tool's own Postgres listens on |

The OpenAI key must be on one line with no spaces inside it. `HELPER_URL` and `OPENAI_BASE_URL` must not
carry a name and password (`https://name:password@...`). Otherwise a command that uses the setting
stops with exit code 2 and a message that names the setting and does not repeat its value:

```
OPENAI_API_KEY is not in a form that can be used. It must be one line with no spaces, and a URL must not carry a name and password. Its value is not shown here.
```

To correct a key, copy it again from https://platform.openai.com/api-keys and put it after
`OPENAI_API_KEY=` in `.env`.

The logs are never deleted by the tool. They hold the full text of every request and answer. The
OpenAI key is replaced by its length wherever it appears in a line; what this does not catch is listed
in `docs/architecture/logger.md`. The database holds the full text of what `test-model` sent and got
back, with the key replaced by its length in the same way.

## Working on the code

```bash
npm run check
```

This runs everything a change must pass: the linter, the type check, the tests with coverage, and the
build. It takes up to a minute and needs no network and no key. You should see
`Test Files  28 passed (28)`, a coverage summary, and no error after the build. The linter also prints
`Found 1 info`, which is not a failure. The tests run the same whatever is in your `.env`.

The tests run against a real Postgres. Before they start, one is brought up in a temporary folder
on a free port, and stopped and removed when they end; each test file makes its own database in
it, so the files can run side by side. It never touches the tool's own data in `data/`.

| Command | What it runs |
|---|---|
| `npm test` | The tests once, with coverage. A browsable report is written to `coverage/index.html`. |
| `npx vitest` | The tests again on every save. Press `q` to stop. |
| `npx tsc --noEmit --watch` | The type check again on every save. Ctrl-C to stop. |
| `npm run typecheck` | The type check once |
| `npm run lint` | The linter once |
| `npm run format` | Rewrites files to the project's style and fixes what the linter can |

`npm run dev` is meant to run both watchers in one terminal. At present it runs the tests once and
then stops, so use the two watch commands above in two terminals.

GitHub runs the same checks on every push and pull request (`.github/workflows/checks.yml`). How the
code is built is described in `docs/architecture/README.md`.

## Primary objective

This section states what the finished tool must do, taken from the brief. None of the email
behaviour it describes is built yet; [Getting started](#getting-started) covers what runs today.

Build a Node.js command-line tool that asks four questions, calls OpenAI's API, and prints an
email that reads as if a person who understands the recipient's business wrote it.

The emails go to companies mainly in iGaming and sports betting: operators, business-to-business
suppliers, affiliates, and companies in payments, risk, data and compliance.

### 1. What the tool asks for

| It asks for | For instance |
|---|---|
| The recipient's name | Alex Gould |
| The company's name | Big Bet Sports |
| A short description of the company | A sportsbook operator with high withdrawal volume and frequent KYC tickets |
| The tone, one of `direct` or `warm` | `direct` |

The brief asks for a project set up with `npm init`, suggests Node's `readline` module for the
questions, and requires the `openai` package for the model call.

### 2. What every email must contain

- The recipient's name.
- The company's name.
- Commentary on why the company's line of business, as read from its description, is a strong
  candidate for automation.
- A clear statement of what Raphie offers: automating support workflows, improving resolution
  time, deflecting repetitive tickets, helping agents.
- A suggestion to meet or have a short call.
- The tone the user chose.

### 3. The go-to-market helper

The brief supplies a public endpoint that returns structured hints about a company from its name.
The tool calls it and uses the answer when it responds successfully.

```
POST https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis
{ "name": "Big Bet Sports" }
```

It answers with these fields:

| Field | In the brief's sample |
|---|---|
| `vertical` | `"igaming"` |
| `companyType` | `"operator"` |
| `operatingRegions` | `["US"]` |
| `supportMotion` | `"high_volume"` |
| `isCryptoRelated` | `false` |
| `kycAmlIntensity` | `"high"` |
| `confidence` | a number from 0.0 to 1.0 |

What the brief requires of the tool here:

- **It can be slow.** Answers are usually fast and occasionally take several seconds.
- **It can fail.** Under load it sometimes answers 503. The email must still be written.
- **Confidence must change what the tool does.** `confidence` says how much the endpoint knows
  about the company. A low-confidence answer must be handled differently from a high-confidence
  one. Where the line is drawn, and what "differently" means, is ours to decide and must be
  explained in a code comment or in this page.
- **The hints must show in the email.** The email is tailored beyond what the description alone
  gives. At the least it reads as written by someone who knows what kind of company the recipient
  works at (an operator, a supplier, an affiliate) and what its support problems are likely to
  be. Which fields add value and which are noise is a judgement the tool makes.

#### How the tool handles confidence

This is the strategy the tool is being built to (`plans/10-agent.md`). The step that applies it
is not built yet; when it is, this section says what the code does, and the push chain checks
that it still does.

**The program decides, not the model.** The helper's `confidence` is turned into one of three
treatments in code, before the prompt is built. The model is never shown the number. It is told
how far it can trust what it is given, in words, so the same confidence always gets the same
treatment and a test can prove it.

| The helper's answer | What the model is given about the company | How the email speaks |
|---|---|---|
| `confidence` of 0.7 or more | the description and every hint, as facts | It states what bears on the company's support work plainly. |
| `confidence` from 0.4 up to 0.7 | the description, and only `vertical` and `companyType`, as likely and not certain | It speaks as someone looking at the company from outside, and claims nothing specific beyond the description. |
| `confidence` under 0.4; or missing, below 0 or above 1; or the helper failed | the description alone | It works from the description and fills what that leaves out from what Raphie sees across businesses of that kind, never as a claim about this company. |

**Why three treatments.** The brief gives two anchors, 0.85 and 0.15, and says they must not be
treated alike. Its two example emails show two ways of speaking about a company. The first
states specifics as known ("the operational complexity that comes with US requirements"). The
second speaks from outside ("From the outside, ApexPay Gaming looks like the kind of business
where…"). The top treatment follows the first example, the middle one follows the second, and
the bottom one is for an answer the helper itself says it knows little about.

**Why the specific hints need more confidence than the broad ones.** `vertical` and
`companyType` are broad: if they are slightly off, the email is still roughly right. The other
four (`operatingRegions`, `supportMotion`, `isCryptoRelated`, `kycAmlIntensity`) are specific
claims. Telling a company it handles crypto, or works under US rules, when it does not, is the
kind of error that marks a cold email as careless. So they are used only at the top.

**What fills the gap when confidence is low.** The prompt carries a fixed background on Raphie
and the support work it does, written from Raphie's own published material. With no hints to
rely on, the email draws on that: the kinds of request a business of this sort usually faces,
put as what Raphie sees across such businesses.

**Where the lines sit.** 0.7 and 0.4 are a judgement, not a measurement: the brief gives only
the two anchors, and the real helper answered nothing but errors while this was built. Each
line is a setting with that default, so it can be moved once real answers have been seen. A
confidence exactly on a line gets the treatment above it.

**What is never done with a hint.** A hint is never mentioned as a hint, and where it disagrees
with the description the person typed, the description wins.

### 4. Rules for the email's text

Raphie's directive is that outbound email must not feel machine-written. The tool enforces all of
these.

Never present:

- An em dash.
- "Furthermore" or "Additionally" at the start of a sentence.
- The word "fantastic".

Structure:

- At most one exclamation mark in the whole email.
- No two sentences in a row begin with the same word.
- No sentence is longer than 30 words.

The brief's two worked examples, an operator and a payments supplier, show the tailoring
expected. They are in `docs/challenge-brief.md`.

### How it will be judged

- Clean, well-organized code.
- Thoughtful prompt design, with the prompt conditioned on the description and on the helper's
  answer.

The brief sizes the work at two to three hours and asks for a note of what would be done with
more time. It is submitted by sharing this repository on GitHub and tagging `agould65`, by 10pm
Eastern on 2026-12-23.

## With more time

### The helper endpoint

The helper endpoint is failing. It returns 503 on every valid request, because the model it
calls was retired on 2026-11-30. I reported it with my logs and root cause analysis
(`docs/helper-endpoint-outage.md`), and was asked to continue and note it here. So the endpoint
I built against is a reverse engineered stub. I worked out its behavior from the brief and from
how the real one responds, and built a local stand-in that does the same: it calls a model for
the hints, returns a 503 some of the time, and varies its response time. Its hints and its
confidence are made up for testing. The tool still calls the real endpoint by default, and the
stand-in answers when it is started with `--helper-stub modelled`. With more time, and a working
endpoint, I would test against the real thing and tune the confidence handling to what it
actually returns.

### The prompt

With more time I would do more prompt refinement. I think that where I have gotten to is solid,
and I have tests to back it up - but I've never written a really good prompt in a few hours, and
prompts continue to evolve over the lifecycle of a project. So what I have built is a durable
refinement infrastructure which I have iterated a few times to show what it can do. It's
designed to create a system to support long term, continual iterative improvement and
stability.

In a fleshed out environment I would leverage the prompt modularization I have written to A/B
test bodies and subject lines (the brief's emails have no subject line yet, so I would add
one), and write modules to track open and engagement rates, allowing us to further leverage the
existing machinery to dial in our accuracy over time.

### Testing

I would also expand the testing suite. Edge cases, like a rewrite after the guards reject a
draft, aren't pinned and tested yet. We also don't have any cost benchmarking.

### Known gaps

These came out of code review during the build. None of them blocked a release, and each is
written down so it isn't lost.

- The test that guards the Postgres shutdown fix depends on timing. It would usually pass even
  with the fix removed. I would replace it with one that holds the server's start back on
  purpose, so the stop always arrives before the process exists.
- When the tool loses a database connection it prints a message and carries on. That message
  has no test of its own.
- Two runs of the tool share one Postgres, and the first to finish stops it under the second.
  The second run no longer crashes, but its later queries fail. I would have each run count
  itself in and out, and stop the server only when the last one leaves.
- If recording a failure to the database also fails, the second error hides the first. I would
  raise both together.
- If creating the database fails right after Postgres starts, Postgres is left running.
- The code that reads whole-number settings exists twice in the config module.
- Only `test-endpoint` says when the helper's stand-in is answering, and the emails table
  cannot record that hints came from a stand-in. Before the email command used the stand-in, I
  would make every command say so and store it with the email, so a made-up confidence can
  never be mistaken for a real one.

### Infrastructure

This is a dev level stub, built as a modular monolith. In a basic deploy, I would hoist it to
pods in a Kubernetes cluster as a single container image, using Argo CD to deploy, AWS or
GitHub secrets management, etc. This sets us up for a high volume distributed deploy if
necessary, and enables us to step into a cloud infrastructure gently. It also sets us up to
break the modules into microservices later, but keeps iteration speed early.

### Prompt injection and red team

I didn't do any prompt injection defense or input sanitization. That's a major hole. The
recipient's name, the company's name and the company description are typed in and go straight
into the prompt, and so does the helper's answer. Any of them could carry text that tries to
talk the model out of its instructions. I usually custom train classifier models for prompt
injection and for subject matter alignment, and that is what I would do here. Until those were
trained, I would sanitize and bound those inputs, mark them in the prompt as data and not
instructions, and validate the helper's answer before it is used.

I didn't red team it either. I would start with those same inputs. After that I'd feed it
inputs built to push it toward the banned forms, and see how often the checks reject a draft.
Edge cases come next: huge descriptions, odd punctuation in names, other languages, companies
outside the market, and confidence values right at the lines. Last, I'd search the logs after a
hostile run for anything that shouldn't be there, like a key. Every finding becomes a failing
test first, same as any other change here.

## How agents work here

This repository is built with AI agents under written rules. The rules, and the tools that
enforce them, are part of the repository:

| Where | What |
|---|---|
| `AGENTS.md` | The rules every agent reads first, each with the reason it exists |
| `plans/` | One plan per feature (a "plate"), an index, and the dated decision log |
| `.claude/skills/` | Procedures an agent follows: finding a bug's cause, fixing it with proof, reviewing, documenting, and taking finished branches to `main` |
| `.claude/agents/` | Subagents with one narrow job each |
| `.claude/hooks/`, `.githooks/` | Checks that run by themselves: on each reply to the owner, before each push, and, when an agent session starts, whether the check before a push is turned on. Also the scripts the push chain uses |
| `.claude/settings.json` | Tells Claude Code which of those checks to run, and when |
| `tests/hooks/` | Tests for the checks that run before a push and on each reply, and for the push chain's scripts |
| `tests/skills/` | Tests for the script a new session uses to read what other sessions did |
| `tests/run-all.sh` | Runs all of those tests with one command |
| `.github/workflows/checks.yml` | Runs the project's checks, and those tests, on GitHub for every push and pull request |
| `docs/architecture/` | How the code is actually built, one document per module, starting at `docs/architecture/README.md` |

The check on each reply needs no setup inside a Claude Code session: `.claude/settings.json`
turns it on. The check before a push is git's own hook and must be turned on once per clone,
as below. Until then no push from the clone is checked, an agent's included; a Claude Code session
started there is told so. The checks and their tests need `git` 2.36 or newer (`git --version`
prints yours), `bash` and `python3` on the machine. The check before a push also runs
`npm run check`, so it needs a Node version named under
[What you need](#what-you-need) and the packages installed by `npm ci`.

Only if you will push from this clone: to turn on the check that runs before a push, once per
clone, from its root:

```bash
git config core.hooksPath .githooks
```

This prints nothing. To confirm the setting:

```bash
git config core.hooksPath
```

You should see `.githooks`. From then on, `git push` is refused with a list of commits while it
holds code that has not been documented and reviewed (`AGENTS.md`, rule 12). A refused push
prints these lines, with one line for each commit held back, and then git's own line saying
it failed to push:

```
pre-push: these commits have not been through the push chain:
  43abb14
Have them documented and reviewed, then push again. In an agent session, run
  /push-chain origin/main..HEAD
That form reviews and records and pushes nothing. /push-chain alone is the owner's release.
To push without it, once: SKIP_PUSH_CHAIN=1 git push ...
```

When no commit is held back, the hook runs `npm run check` and shows its output. If that passes, git
pushes as usual. If it fails, or if the packages are not installed, the push is refused with a line
that says which.

To see the refusal without sending anything, add `--dry-run` to the push. It shows a refusal
only once you have made a commit that changes code; on a fresh clone git says
`Everything up-to-date`. On a new branch git
wants `git push -u origin <branch>`; a bare `git push` stops earlier, with git's own message about
a missing upstream. The one-push skip shown in the message is for the repository's owner only, and it
does not skip `npm run check`.

Clearing a refusal means running the push chain, which needs Claude Code installed and signed in.
How far it goes depends on how it is started:

- **`/push-chain` typed by the owner goes all the way to GitHub.** It gathers the branches their
  agents have marked ready into one release branch, builds and tests it, documents and reviews
  it, pushes that branch and watches its run on GitHub, moves `main` only when the run is green,
  and checks a fresh clone. No second `git push` is needed. It also
  needs GitHub's `gh` tool, signed in, and the right to push to this repository. Do not type it
  only to clear a refusal.
- **`/push-chain <from>..<to>`**, for example `/push-chain origin/main..HEAD`, documents and reviews
  those commits, records the result and pushes nothing. The same holds when an agent starts the
  chain itself. Then push again.

To run every test of these checks and scripts, from the root of the clone:

```bash
tests/run-all.sh
```

It runs three test files, takes up to a minute, and needs no network. You should see:

- one `ok` line for each check on what runs before a push and on the push chain's scripts, ending in `all tests passed`;
- then, for the check on each reply and again for the script that reads other sessions, a row of
  dots, a line starting `Ran` with the number of tests, and `OK`;
- `every test suite passed` on the last line. If anything failed, the last line says how many test
  suites failed instead.

A line starting `==` names each test file before its output; that file can be run on its own by
typing what follows the `==`. The tests build throwaway git repositories under `.test-tmp/`, which
git ignores, and remove them afterwards.
