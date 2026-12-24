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
- An OpenAI API key, for `test-model` only. Everything else runs without one.

### 1. Get the code and install

```bash
git clone https://github.com/brianaderer/raphie.git
cd raphie
npm ci
```

`npm ci` installs the exact versions this project names. It ends with a line such as
`added 95 packages, and audited 96 packages in 2s`; the number can differ between machines. If it
warns `EBADENGINE`, your Node version is wrong.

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

You should see lines starting with `·` as the request is made, the model's answer as it is written,
and then the provider, the model, the number of attempts, the log's path, and a line of figures
starting `Tally`. Without a key it prints `OPENAI_API_KEY is not set. Put it in .env (see .env.example).`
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
| `test-model [prompt] [--instructions '<text>']` | Sends the prompt to the model and prints its answer as it arrives. |
| `show-log [file]` | Prints a log file in readable form: today's, unless you name one. |

A command ends with exit code 0 when it worked, 1 when what it tried failed, and 2 when it was typed
wrong or a setting is wrong or missing.

**The helper's stand-in.** Put `--helper-stub <scenario>` before the command to have a small server on
your machine answer in place of the real helper for that run:

| Scenario | What it does |
|---|---|
| `as-specified` | What the brief describes: mostly quick, about one in ten a 503, about one in ten slow (3 to 8 seconds). Used when no scenario is named. |
| `always-unavailable` | Always a 503, so you can watch the retries fail. |
| `high-confidence` | Always answers, with `confidence` 0.85. |
| `low-confidence` | Always answers, with `confidence` 0.15. |

Without the flag, `test-endpoint` offers the real helper. On 2026-12-23 that answered 503 to every
valid request (`docs/helper-endpoint-outage.md`). While it does, the command tries up to three times,
prints `No usable answer after 3 attempt(s)` with each attempt, and ends with exit code 1.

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
in `docs/architecture/logger.md`.

## Working on the code

```bash
npm run check
```

This runs everything a change must pass: the linter, the type check, the tests with coverage, and the
build. It takes about ten seconds and needs no network and no key. You should see
`Test Files  18 passed (18)`, a coverage summary, and no error after the build. The linter also prints
`Found 1 info`, which is not a failure. The tests run the same whatever is in your `.env`.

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

I think there is still more first-paragraph alignment that can be done to make the model feel
more human.

### Tone

The tool only has the two tones from the brief, direct and warm. At the moment it switches
between them: tone is an enum, and each tone has its own section of the prompt. If tone were
dynamic on a live copy, that wouldn't work as an enum. The prompt would have to be redrafted to
handle dynamic tones, or perhaps the enum expanded based on what we were given. For now we have
only what we have observed, and this may be a bit overfit depending on the spec.

### Testing

I would also expand the testing suite. Edge cases, like a rewrite after the guards reject a
draft, aren't pinned and tested yet. We also don't have any cost benchmarking.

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
