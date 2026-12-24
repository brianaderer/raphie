# raphie

A command-line tool that writes one cold outreach email at a time, from Raphie to a company that
might benefit from customer service automation. It is a solution to Raphie's code challenge; the
brief is kept word for word in `docs/challenge-brief.md`.

**Where it stands:** the command that asks the brief's four questions and writes the email is
built: `npm run cli` with nothing after it starts it. So are the commands it is built on, which can
be run by hand: one that calls an endpoint, one that sends a prompt to the model, and one that shows
the log. Three more look back at a run by its key: one shows the email it wrote, one lists its
checkpoints, and one resumes it from a checkpoint. A written email is stored with its run and
checkpoints, and as a row of the database's `emails` table, which is what the viewer reads.

## Getting started

### What you need

- `git`.
- **Node.js 24, or 26 or later**, which brings `npm`. Check with `node --version`; it should print a
  version that starts with `v24`, or with `v26` or higher. Get it from https://nodejs.org, or run `nvm install` in the clone if you use `nvm`. The
  test tool does not support Node 23 or 25.
- An OpenAI API key, to write an email, for `test-model`, for `resume` and for the `modelled`
  stand-in of the helper. Everything else runs without one.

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

### 3. Write an email

This needs the key from step 2, uses the network, and is charged to your OpenAI account. For the
go-to-market helper the tool asks its own stand-in helper, a small server it starts on your
machine for the run and stops at the end. Here the stand-in plays a fixed answer with high
confidence, so the run is the same every time:

```bash
npm run cli -- --helper-stub high-confidence
```

It asks four questions, one at a time. Type an answer to each and press Return; an empty answer is
asked again, and the tone must be `direct` or `warm`:

```
Recipient's name: Jordan Quill
Company name: Riverline Sportsbook
A short description of the company: A sportsbook with many settlement questions on weekend fixtures
Tone (direct or warm): direct
```

You should then see the run's progress, with your own key, figures and path (the first time, the
tool also sets up its own Postgres in `data/postgres`, which takes a few seconds more):

```
Run: 2365169b-576b-4b24-94b5-c7e08cf64110
The helper's stand-in is answering, playing "high-confidence".
Asking the helper about Riverline Sportsbook. Waiting up to 60 seconds in all, at most 20 for each attempt.
Hints: confidence 0.85, so every hint is given as fact.
Draft 1: writing
Draft 1: checking
Draft 1: passed
```

then the email, starting `Hi Jordan,` and ending `Best,` and `Raphie`, and after it:

```
Alignment, reported only and rejecting nothing: tone alignment <number>, input-output correlation <number> (text-embedding-3-small).
Run: 2365169b-576b-4b24-94b5-c7e08cf64110
Log: /path/to/raphie/logs/2026-12-23.log
```

A draft that breaks one of the brief's rules shows `Draft 1: rejected` and each rule it broke, and
the model is asked again, three drafts at most. Only the email goes to standard output, so
`npm run --silent cli -- --helper-stub high-confidence > email.txt` saves the email alone, with the
questions and the progress still on the screen. Without `--silent`, npm's own banner is written to
the file too. The four answers can be given as options instead:

```bash
npm run cli -- --helper-stub high-confidence write-email --recipient 'Jordan Quill' --company 'Riverline Sportsbook' --description 'A sportsbook with many settlement questions on weekend fixtures' --tone direct
```

**With nothing named, the stand-in plays `modelled`.** `npm run cli -- write-email` with no flag
asks the stand-in in its `modelled` scenario, which asks a real model about the company (one more
paid call) and may take some seconds; you then see `Still waiting on the helper` before the
`Hints:` line. To have every run use another scenario, set `HELPER_STUB=<scenario>` in `.env`;
`--helper-stub <scenario>` before the command wins for one run. The scenarios are listed under
[Commands](#commands).

**When the helper is unavailable, no email is written.** When the helper gives no usable answer
after the tool's retries (it answers 503 every time, or never answers), the tool writes no
email: it reports the failure and ends with exit code 1, and the model is never asked. To see
it, run the same command with the stand-in always unavailable:

```bash
npm run cli -- --helper-stub always-unavailable write-email --recipient 'Jordan Quill' --company 'Riverline Sportsbook' --description 'A sportsbook with many settlement questions on weekend fixtures' --tone direct
```

You should see nothing on standard output, and this on standard error, with your own key, port,
times and path, after about two seconds of retries:

```
Run: dafabe5c-ad7c-4a6e-9225-5441b07b09c4
The helper's stand-in is answering, playing "always-unavailable".
Asking the helper about Riverline Sportsbook. Waiting up to 60 seconds in all, at most 20 for each attempt.
· helper, attempt 1: answered, unavailable (503), 10 ms
ALERT  helper  failed  http://127.0.0.1:58429/company-analysis  10 ms  attempt 1: answered, unavailable (503)
· helper, retry in 575 ms
· helper, attempt 2: answered, unavailable (503), 3 ms
ALERT  helper  failed  http://127.0.0.1:58429/company-analysis  3 ms  attempt 2: answered, unavailable (503)
· helper, retry in 854 ms
· helper, attempt 3: answered, unavailable (503), 3 ms
ALERT  helper  failed  http://127.0.0.1:58429/company-analysis  3 ms  attempt 3: answered, unavailable (503)
No email: the helper was unavailable, and no email is written without its answer.
No usable answer after 3 attempt(s): answered, unavailable.
  attempt 1: answered, unavailable (503), 10 ms  {"error":"Failed to analyze company go-to-market hints","message":"API service temporarily unavailable"}
  attempt 2: answered, unavailable (503), 3 ms  {"error":"Failed to analyze company go-to-market hints","message":"API service temporarily unavailable"}
  attempt 3: answered, unavailable (503), 3 ms  {"error":"Failed to analyze company go-to-market hints","message":"API service temporarily unavailable"}
To resume it: npm run cli -- resume dafabe5c-ad7c-4a6e-9225-5441b07b09c4
Run: dafabe5c-ad7c-4a6e-9225-5441b07b09c4
Log: /path/to/raphie/logs/2026-12-23.log
```

A helper that answers with a low `confidence` is a different case: it answered, and the email is
written from the description
([How the tool handles confidence](#how-the-tool-handles-confidence)).

A run that stopped part-way prints `To resume it: npm run cli -- resume <run key>`: that command
continues it from its last checkpoint without paying again for a draft already written (step 6).
A run that ended because the helper was unavailable asks the helper again when resumed.
`write-email` has no resume option of its own; `write-email --resume` ends with exit code 2. Without a key it prints
`OPENAI_API_KEY is not set. Put it in .env (see .env.example).` and asks nothing.

### 4. Call the helper's stand-in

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

### 5. Ask the model something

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

### 6. Look back at what was asked

```bash
npm run cli -- show-email
```

It needs no key and calls no model. If it stops with `Address already in use` on port `54329`, the
paragraph on that port under [The database](#the-database) says how to find and stop the server
holding it. You should see `Recorded prompts, newest first:`, then one
numbered line per run (when it was asked, in UTC, whether it `succeeded`, `failed` or is
`unfinished`, and the start of its prompt), then `Which one? (1-2)`. Type a number and press Return.
With nothing recorded yet, it prints
`Nothing has been recorded yet: no prompt has been given to the tool.` and exits.
For a run that wrote an email you see `To:`, `Tone:` and `Description:`, a blank line and the body as
it was stored. For a run of `test-model` you see `Prompt:`, a blank line and the model's saved
answer. Name a run instead,
`npm run cli -- show-email <run key>`, and it is shown with nothing asked. A failed run prints the
step it failed at and why, and ends with exit code 1; a key no run has ends with exit code 2.

To see a run's checkpoints, and to resume it (in these commands and the one above, replace
`<run key>` with a run's key, which `show-email` prints after `Run:`):

```bash
npm run cli -- list-checkpoints <run key>
npm run cli -- resume <run key>
npm run cli -- resume <run key> --from <checkpoint id>
```

The first prints `Run: ` and the key, then a line per checkpoint: its id, its step and its time,
such as `1f1ff2c3-fd78-6990-ffff-aae030715f9d  input      2026-12-23T23:54:53.993Z`. A run of
`test-model` has three: `input`, `__start__` and `hello`.

`resume` is the one command that continues a run, whichever graph made it, and it asks nothing:
the checkpoint holds the prompt and the model the run first used. With no checkpoint named it
continues from the run's last; for a finished run there is nothing left to run, so it prints
`Run: <key>`, the saved answer, the provider, the model, the log's path and the tally, and sends
nothing. With `--from` and the id of an earlier checkpoint it runs the steps after it again:
you see the request's lines and the answer as `test-model` shows them, and the model is sent the
same body as the first time, byte for byte. A run of `write-email` is resumed the same way and
shows what `write-email` shows: the email alone on standard output, and on standard error the
key, the lines of any step run again, the alignment score, the key again and the log's path; its
checkpoints are `input`, `__start__`, `hints`, `prompt`, `write`, `guards` and `alignment`.
The new checkpoints are listed after the old ones,
the first of them ending `resumed from <id>`. It needs the key from step 2, as it may ask the
model again.

A run key no run has, or a checkpoint id the run does not have, prints only the error, such as
`No pipeline run is recorded under the key <key>.` or `The run <key> has no checkpoint <id>.`,
ends with exit code 2, and creates no run.

### 7. Run the compiled copy

The steps above run the TypeScript source. To compile it to JavaScript and run that instead, as a live
install would:

```bash
npm run build
npm start -- --helper-stub high-confidence test-endpoint --body '{"name":"Big Bet Sports"}'
```

The build prints only the command it runs. It compiles the code into `dist/` and copies the files
under `src/` that are not TypeScript, the prompt texts, to the same places there. The second command asks for the URL and answers as in
step 4. `npm start` takes the same commands as `npm run cli`, and compiles again by itself when the
source is newer.

## Commands

Run `npm run cli -- help` to see this list; `--help` and `-h` do the same. `npm run cli` with
nothing after it runs `write-email`.

| Command | What it does |
|---|---|
| `write-email [--recipient '<name>'] [--company '<name>'] [--description '<text>'] [--tone direct\|warm]` | Asks the brief's four questions, leaving out any an option answered, writes the email through the agent, and prints it alone on standard output (to save it to a file, use `npm run --silent cli`, or npm's own banner is written to the file too); the questions, the progress, the alignment score, the run's key and the log's path go to standard error. Ends with 1 when no email could be written (the helper unavailable after its retries, the model failing, or every draft rejected), and 2 when an option is wrong or input ends before the four are answered. |
| `help`, `--help` or `-h` | Prints this list. |
| `test-endpoint [url] [--body '<json>']` | Sends the body to the URL as a POST and prints the answer and the attempts it took. Asks for whichever is missing; Return takes the default shown. |
| `test-model [prompt] [--instructions '<text>']` | Runs the agent's one-step stub graph, which sends the prompt to the model through the request handler; prints the answer as it arrives, and stores the run and its checkpoints in the database under a new run key, which it prints first. |
| `list-checkpoints <run key>` | Lists the run's checkpoints, oldest first: each one's id, the step whose result it holds (`input`, `__start__`, `hello` for a `test-model` run; `hints`, `prompt`, `write`, `guards`, `alignment` for an email run), and its time in UTC to the millisecond. Needs no key and calls no model. |
| `resume <run key> [--from <checkpoint id>]` | The one command that resumes a run, of either graph. Continues it from that checkpoint, or from its last when none is named, and asks nothing: the checkpoint holds the prompt and the model the run first used, so the call goes out with the same body as the first time. A run with nothing left to run prints its saved answer or email and sends nothing. Needs the OpenAI key. |
| `show-log [file]` | Prints a log file in readable form: today's, unless you name one. |
| `show-email [run key]` | Lists the recorded prompts, newest first, and asks which one to show; with a run's key, shows that one without asking. Shows the email's body exactly as stored or, for a `test-model` run, the model's saved answer; a failed run's step and error; or that the run has not finished. Only reads: no model, no file written, no row changed. |

A command ends with exit code 0 when it worked, 1 when what it tried failed or the database it needs
could not be made ready, and 2 when it was typed wrong, a setting is wrong or missing, or a run key
or checkpoint id names nothing. A new run is never started under a key a run already has: that is
refused with exit code 2, and the first run is left as it was.

**The helper's stand-in.** For the go-to-market helper, `write-email`, `test-endpoint` and `resume`
ask the tool's own stand-in helper: a small server the tool starts on your machine for the run.
Each says so, and the scenario, in a line before it asks: `The helper's stand-in is answering,
playing "modelled".` (`resume` says it only when the run it continues still has the helper to ask.) With
nothing set it plays the scenario `modelled`. `HELPER_STUB=<scenario>` in `.env` chooses another
for every run, and `--helper-stub <scenario>` before the command wins for one run. A value that
is no scenario stops the program with exit code 2 and the list of scenarios. The scenarios:

| Scenario | What it does |
|---|---|
| `as-specified` | What the brief describes: mostly quick, about one in ten a 503, about one in ten slow (3 to 8 seconds). Used when the flag is given with no scenario. |
| `always-unavailable` | Always a 503, so you can watch the retries fail; `write-email` then writes no email and ends with exit code 1. |
| `high-confidence` | Always answers, with `confidence` 0.85. |
| `low-confidence` | Always answers, with `confidence` 0.15. |
| `modelled` | The helper mock: a real model makes up plausible hints for any company, for testing, and the `confidence` is drawn at random. Needs `OPENAI_API_KEY`, makes one real model call per helper request, and is charged to your OpenAI account. Used when neither the flag nor `HELPER_STUB` names a scenario. See below. |

The first four have no model: they know the three companies the brief names and answer every other
name the same way, so they are what the tests use. `modelled` is for trying the tool on any
company:

```bash
npm run cli -- --helper-stub modelled test-endpoint --body '{"name":"Big Bet Sports"}'
```

Press Return at the URL question, as in step 4. After a few seconds you should see `Status: 200` and
the seven hints. The hints are made up, for testing: the model gives a plausible answer for every
field, whether or not it knows the company, and never answers `unknown`. The `confidence` is not the
model's; it is drawn at random, evenly between 0 and 1, to two decimal places, so any company's name
can land on either side of the confidence line. Run the command again to see the other side. Two
requests for the same company are two model calls, and may get different hints as well as a
different confidence.

It is not always quick or available: about 6 requests in 100 get a 503 at once, with no model
call, which `test-endpoint` retries; about 24 in 100 are held back, so the answer comes no sooner than
5.7 to 14.9 seconds after the request (a floor, not added to the model's own time); a body with a
`description` and no `name` is accepted. When the model fails, the answer is a 503 whose message
begins `LLM API request failed:`; when its answer is not the six facts it is asked for, a 503 that
says so. Every
model call is in the request log whole. Without `OPENAI_API_KEY` the program stops at once with exit
code 2 and `OPENAI_API_KEY is not set.`

If you set `HELPER_URL` to an address of your own, and name no scenario by the flag or by
`HELPER_STUB`, the three commands ask that address and start no stand-in. Against a helper that
answers 503 every time (try `--helper-stub always-unavailable`), `test-endpoint` tries up to three
times, prints `No usable answer after 3 attempt(s)` with each attempt, and ends with exit code 1.

## The smoke suite

The smoke suite runs the real email graph on a set of cases, a chosen number of times each, against
the live model and the tool's own stand-in helper, and grades what comes out (`plans/15-smoke-and-evals.md`). It
is how a change to a prompt or a model is seen to change the emails, which `npm test` cannot show.
**It makes paid calls**, so `npm test` and `npm run check` never start it; a person does.

Before the first run, set in `.env` the key, a spending limit, and the price of each model it uses,
in dollars per million tokens, from OpenAI's pricing page (https://platform.openai.com/docs/pricing):

```bash
OPENAI_API_KEY=...
SMOKE_LIMIT_USD=2
SMOKE_PRICES=gpt-5.5=<input>/<output>,text-embedding-3-small=0.02
```

It refuses to start, with exit code 2 and a line for each thing missing, when the key, the limit or
a price is not set; it then makes no call.

| What you want | Command |
|---|---|
| Every case (six, in `evals/cases/`), five passes each | `npm run smoke` |
| Five passes on each of the brief's two examples, and nothing else | `npm run smoke -- --cases brief-operator,brief-payments --passes 5` |
| Two suite runs side by side | `npm run smoke:compare -- evals/results/<first> evals/results/<second>` |

`--limit-usd <dollars>` on the command line stands in for `SMOKE_LIMIT_USD`. While it runs, the
suite prints one line per pass, such as `brief-operator, pass 1: passed (1 drafts, 3 paragraphs,
14.2 s)`, then the two files it wrote:

```
Report: evals/results/2026-12-23T23-17-07.192Z/report.md
Results for comparing: evals/results/2026-12-23T23-17-07.192Z/results.json
```

`report.md` is for reading: every email whole, by case and pass, with the brief's sample beside
the two examples' emails (and the two other-tone cases'); for each email what the helper gave and
which confidence treatment it earned, each draft's guard verdicts and issues, the paragraph count,
every check, every score (the whole body, and each paragraph against the sample's paragraph in
the same place), its run key and its time; then each case's figures (the shares, and each score's
median, lowest, highest and spread); then the calls and tokens in all. `results.json` holds the
same for a program. `evals/results/` is ignored by git.

`npm run smoke:compare` reads two such folders and prints, per case, the shares and each score's
median and spread in the first run beside the second, so two versions of a prompt can be graded
against each other. It calls nothing.

Runs worth keeping are committed under [`performance/`](performance/README.md), each pinned to
the commit it measured and the day it ran, with one row per case in
[`performance/index.md`](performance/index.md).

**What a suite run calls, at most.** Each pass asks the helper once (with its retries) and the
model for up to three drafts (`GUARDS_MAX_DRAFTS`), each draft one request of up to
`OPENAI_MAX_ATTEMPTS` attempts; then it makes one embedding request, or none when every text in it
was embedded already. One more embedding request, at the start, embeds the two tone texts and the
two samples. So the full suite (30 passes) makes at most 90 writing requests and 31 embedding
requests, and the two examples at five passes (10 passes) at most 30 and 11. The spending limit
stops it sooner: before each pass it adds that pass's worst case (three drafts at the largest
writing call so far, and the largest embedding request so far) to what has been spent, and starts
no pass that would cross the limit; the passes already run are kept and reported, and it ends
with exit code 1. The first pass always starts, since nothing has been seen to price it by.

A pass that fails (the helper unavailable, the model down, every draft rejected) is a result in the report, with its
reason, and the suite goes on. A body that does not have three paragraphs fails its pass. The
helper is always the tool's own stand-in: each case file names the scenario it plays
(`helperScenario`), the suite starts the stand-in on that scenario for each pass, and the report
names it under the case. The brief's operator example and its other-tone twin play
`high-confidence`; the payments example, its twin, the affiliate and the thin description play
`low-confidence`. A fixed scenario makes a case the same on every run; `modelled` is allowed in a
case file and makes it vary. The suite reads neither `HELPER_URL` nor `HELPER_STUB`, so nothing
in `.env` changes which helper a case gets. A case whose scenario is `always-unavailable` fails
each pass with no email and no writing call, the helper's failure as its reason.

The suite uses the tool's database like any run, so it starts the tool's own Postgres unless
`DATABASE_URL` is set. How it is built: `docs/architecture/evals.md`.

## The database

The tool keeps a Postgres database: what it reads back about a run of the model pipeline, and
the responses outside services gave it. `write-email`, `test-model` and the smoke suite use it, for
their runs, the answers and the checkpoints a run is resumed from. The request log stays the full account for a person to read.

**For now, the tool runs Postgres itself, as a stand-in.** `npm ci` installs real Postgres
binaries through the `embedded-postgres` package; the tool starts them when it needs the
database and stops them when it exits. The data is kept in `data/postgres` inside the clone,
which git ignores, and stays from one run to the next; the server listens only on `127.0.0.1`,
port `54329`. This is not how it would run in production: there the tool would be given the
address of a managed Postgres in `DATABASE_URL`, and would start nothing. Run one command that
uses the database at a time: a second one started meanwhile shares the first one's Postgres, and cannot store its run once
the first ends and stops it (OPEN-44 in `plans/90-open-questions.md`). Docker is not used:
the tool is not production-ready, and a container makes the data harder to get in and out.

Every clone and git worktree on one machine uses port `54329` unless `DATABASE_PORT` says
otherwise. A run that is killed, not ended, leaves its Postgres running and holding that port,
and the next run from any other folder stops with `Address already in use`
(OPEN-53 in `plans/90-open-questions.md`). To find the server holding the port:

```bash
lsof -nP -iTCP:54329 -sTCP:LISTEN
ps -o command= -p <pid>
```

The second command prints the server's command line, and the folder after `-D` is the clone it
belongs to. Stop it with `kill <pid>`, which shuts Postgres down in order and deletes nothing,
or run on another port for one command: `DATABASE_PORT=54330 npm run cli -- ...`.

The tables are declared in `src/database/schema.ts`. After changing that file, run
`npm run database:migration`, which writes the change as a new numbered SQL file in
`migrations/`; commit it with the change. Migrations are applied by themselves when the database
is opened.

## Settings

Set these in `.env`, or in front of a command for one run (`LOG_LEVEL=trace npm run cli -- ...`),
which wins over the file. All but the key are optional. Limits are whole numbers above zero, and
the two confidence lines numbers from 0 to 1; a setting that you uncomment must be given a value.

| Setting | Unset | What it does |
|---|---|---|
| `OPENAI_API_KEY` | no model requests | Your OpenAI key |
| `HELPER_STUB` | `modelled` | The scenario the tool's own stand-in helper plays for `write-email`, `test-endpoint` and `resume`: `as-specified`, `always-unavailable`, `high-confidence`, `low-confidence` or `modelled`. `--helper-stub` before the command wins for one run |
| `HELPER_URL` | the tool's own stand-in helper | An address of your own for the helper. Asked only when neither `HELPER_STUB` nor the flag names a scenario |
| `HELPER_ATTEMPT_TIMEOUT_MS` | `20000` | How long one attempt may take, in milliseconds |
| `HELPER_MAX_ATTEMPTS` | `3` | How many attempts one request may make |
| `HELPER_TOTAL_BUDGET_MS` | `60000` | How long one request may take in all |
| `HELPER_FIRST_BACKOFF_MS` | `500` | The first wait between attempts, which then doubles |
| `HELPER_CONFIDENCE_HIGH` | `0.7` | A helper's answer at or above this confidence is given to the model as facts (see "How the tool handles confidence") |
| `HELPER_CONFIDENCE_LOW` | `0.4` | At or above this, and below the line above, only the broad kind of company is given; below it, no hint is given. It may not be above `HELPER_CONFIDENCE_HIGH`. |
| `HELPER_SLOW_ALERT_MS` | `5000` | An attempt on the helper that takes longer than this prints an alert |
| `GUARDS_MAX_DRAFTS` | `3` | The most drafts of one email the model is asked for: the first, and a rewrite after each rejection. When the last is rejected, no email is output |
| `LOG_DIRECTORY` | `logs` | The folder for the logs |
| `LOG_LEVEL` | `debug` | The least level written: `trace`, `debug`, `info`, `warn`, `error` or `fatal` |
| `OPENAI_ATTEMPT_TIMEOUT_MS`, `OPENAI_MAX_ATTEMPTS`, `OPENAI_TOTAL_BUDGET_MS`, `OPENAI_FIRST_BACKOFF_MS` | the matching `HELPER_` limit | The same four limits, for requests to OpenAI |
| `OPENAI_SLOW_ALERT_MS` | `5000` | An attempt on the model that takes longer than this prints an alert |
| `OPENAI_BASE_URL` | OpenAI's own address | Where OpenAI's API is, for a proxy |
| `OPENAI_PROMPT_CACHING` | `on` | `on` or `off`. On, each request to OpenAI carries a cache key named for its kind, and the input tokens served from OpenAI's prompt cache are counted in the model call tally (`logs/model-calls-<day>.log`). Off, neither. OpenAI caches a prompt's opening on its own either way. |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | The OpenAI model that turns text into vectors, for the scores. The smoke suite reads it. The email command does not read it yet and uses this default |
| `SMOKE_LIMIT_USD` | the smoke suite will not start | The most, in dollars, one smoke suite run may spend; `--limit-usd` on its command line wins |
| `SMOKE_PRICES` | the smoke suite will not start | Each model's price in dollars per million tokens, as `model=input/output` separated by commas; an embedding model has only an input price |
| `SMOKE_PASSES_PER_CASE` | `5` | How many passes the smoke suite runs on each case; `--passes` wins |
| `SMOKE_RESULTS_DIRECTORY` | `evals/results` | Where the smoke suite makes one results folder per suite run |
| `SMOKE_CASES_DIRECTORY` | `evals/cases` | A folder of case files for the smoke suite to run in place of its own |
| `HELPER_MOCK_SHORTEST_HOLD_MS`, `HELPER_MOCK_LONGEST_HOLD_MS` | `5700`, `14900` | In the `modelled` scenario, the shortest and longest time a held answer is held, from the request's arrival. The shortest may not be above the longest; if it is, the command stops with exit code 2. With only one set, the other's default counts. |
| `DATABASE_URL` | the tool's own Postgres | The address of a Postgres run elsewhere. When it is set, the tool starts none of its own. It may carry a name and password; the address and its password are kept out of the log and out of every stored record of a run. A password shorter than 8 characters is accepted, but only the whole address is searched for, not the password alone. |
| `DATABASE_DIRECTORY` | `data/postgres` | Where the tool's own Postgres keeps its data |
| `DATABASE_PORT` | `54329` | The port the tool's own Postgres listens on |

The OpenAI key must be on one line with no spaces inside it, and at least 8 characters long; a
shorter value could not be told apart from ordinary words, so it could not be kept out of the log
and the screen. `HELPER_URL` and `OPENAI_BASE_URL` must not
carry a name and password (`https://name:password@...`). Otherwise a command that uses the setting
stops with exit code 2 and a message that names the setting and does not repeat its value:

```
OPENAI_API_KEY is not in a form that can be used. It must be one line with no spaces, and a URL must not carry a name and password. Its value is not shown here.
```

or, for a key that is too short:

```
OPENAI_API_KEY is shorter than 8 characters, too short to be kept out of the log and the screen by its value, so it is refused. Its value is not shown here.
```

To correct a key, copy it again from https://platform.openai.com/api-keys and put it after
`OPENAI_API_KEY=` in `.env`.

The logs are never deleted by the tool. They hold the full text of every request and answer. The
OpenAI key is replaced by its length wherever it appears in a line; what this does not catch is listed
in `docs/architecture/logger.md`. The database holds the full text of what `write-email`, `test-model` and the
smoke suite sent and got back, with the key replaced by its length in the same way. What a model
wrote is printed the same way, by `test-model` as it streams in, by `write-email`, by `resume` and
by `show-email`, and so is a service's error printed when a request fails: a key repeated in
either is shown as `[hidden, <n> characters]`. While the text streams,
an end that could be the start of the key waits until the next piece shows whether it is.

## Working on the code

```bash
npm run check
```

This runs everything a change must pass: the linter, the type check, the tests with coverage, the
end-to-end tests from their recordings (below), and the build. It needs no network and no key. You should see a line such as
`Test Files  81 passed (81)` with none failed, a coverage summary, then `Test Files  3 passed (3)` for the end-to-end tests, and no error after the build. The linter also prints
`Found 1 info`, which is not a failure. The tests run the same whatever is in your `.env`.

The tests run against a real Postgres. Before they start, one is brought up in a temporary folder
on a free port, and stopped and removed when they end; each test file makes its own database in
it, so the files can run side by side. It never touches the tool's own data in `data/`.

| Command | What it runs |
|---|---|
| `npm run dev` | The tests and the type check, side by side in one terminal, again on every save. Ctrl-C to stop. |
| `npm test` | The tests once, with coverage. A browsable report is written to `coverage/index.html`. |
| `npm run typecheck` | The type check once |
| `npm run lint` | The linter once |
| `npm run format` | Rewrites files to the project's style and fixes what the linter can |

`npm run dev` is for working on the code; it does not run the tool, and it takes no command. Run
the tool with `npm run cli -- <command>` in a second terminal. Each line it prints starts with
`[test]` or `[types]`, for the test tool and the type checker. Once both have started you should
see `PASS  Waiting for file changes...` from the tests and
`Found 0 errors. Watching for file changes.` from the type check. Saving a file under `src/` or
`tests/` re-runs the tests that reach it and checks the types again; saving a prompt's Markdown
file under `src/` re-runs every test, because no test imports a prompt, it reads it. Saving
`.env` re-runs nothing, since the tests do not read it. The tests' Postgres starts once, when
`npm run dev` starts, and is stopped when you press Ctrl-C. The test tool's own keys, such as
`q`, do not reach it here; Ctrl-C is the way to stop.

### End-to-end tests

These run the program as a person runs it, as its own process, through the real graph, the real
database and the real checkpointer. Only the model is either the real one or a recording of it.
This is a first version: the framework and the basic cases, and it is expected to be improved on.
The cases are the email command on the brief's two examples (the first direct with the helper's
stand-in at high confidence, the second warm at low confidence), the first example again at low
confidence, so the same company is written with and without the hints, the first example with the
helper always unavailable, which ends with the failure
reported, no email and exit code 1, the `test-model`
command saying hello, and five cases of `resume`: a finished `test-model` run resumed from its
last checkpoint, which sends nothing and prints the saved answer; one resumed from its first
checkpoint, which sends the model the same request again; a `write-email` run resumed from its
last checkpoint, from the one holding the helper's hints and from the one holding the passed
draft, which sends nothing, then the first draft's request again, then the score's request again
with the same email printed; a checkpoint id the run does not have; and a run key no run has.
The last two end with exit code 2, send nothing and create no run. A fuller version adds a check
against a helper at an address of your own, a case whose recording holds a rejected draft and its rewrite, and more
cases than the basics. The plan is `plans/16-end-to-end-tests.md`.

| Command | What it needs | What it does |
|---|---|---|
| `npm run test:e2e` | Nothing: no key, no network | Plays each case's recording, from `tests/e2e/recordings/`, to the program, and checks that it prints exactly what it printed when the case was recorded. This is the one CI runs. |
| `npm run test:e2e:hot` | `OPENAI_API_KEY` in the environment, and the network | Runs each case against the real model and checks only what must hold whatever the model writes. It costs real model calls, and embedding calls for the email cases. |
| `npm run test:e2e:record` | The same as hot | A hot run that also writes each case's recording again, only when its checks hold. Add `-- -t "<case>"` for one case. Read the new file before you commit it. |

The key is read from the environment, not from `.env`, so load it first in the same shell, for
example `set -a && . ./.env && set +a && npm run test:e2e:hot`. Hot and record refuse to run when
`CI` is set or the key is missing.

The cold run should end with `Tests  10 passed (10)`. When the program sends something the recording
does not hold, for example because a prompt's text changed, the case fails with a message that
names the request, where it first differs from the recording, and the command to record it again:

```
The nearest recording, exchange 1 of tests/e2e/recordings/test-model-says-hello.json, first differs at body.instructions:
  recorded: "Answer plainly and briefly."
  sent:     "Answer plainly and kindly."
  npm run test:e2e:record -- -t "test-model says hello"
```

GitHub runs the same checks on every push and pull request (`.github/workflows/checks.yml`). How the
code is built is described in `docs/architecture/README.md`.

## Primary objective

This section states what the finished tool must do, taken from the brief. `write-email` is
the command that does it; [Getting started](#getting-started) shows it running.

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
The tool's client calls it and uses the answer when it responds successfully. By default the
tool asks its own local stand-in for the helper instead; the endpoint itself is asked only when
`HELPER_URL` names it (see Settings).

```
POST /company-analysis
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
- **It can fail.** Under load it sometimes answers 503. The tool retries within a stated budget
  (three attempts and 60 seconds in all, by default). When the helper is still unavailable after
  that, no email is written: the command reports the failure and ends with exit code 1. The
  brief's sentence says the endpoint may answer 503; it does not ask for an email without the
  helper.
- **Confidence must change what the tool does.** `confidence` says how much the endpoint knows
  about the company. A low-confidence answer must be handled differently from a high-confidence
  one. Where the line is drawn, and what "differently" means, is ours to decide and must be
  explained in a code comment or in this page.
- **The hints must show in the email.** The email is tailored beyond what the description alone
  gives. At the least it reads as written by someone who knows what kind of company the recipient
  works at (an operator, a supplier, an affiliate) and what its support problems are likely to
  be. Which fields add value and which are noise is a judgement the tool makes.

#### How the tool handles confidence

This is the strategy the tool is built to (`plans/10-agent.md`). The code that applies it is
built: `src/agent/confidence.ts` draws the lines, with this reasoning at its head, and
`src/agent/prompt/company-info.ts` gives the model what each treatment allows. The email
graph's hints step chooses the treatment once, when the helper answers, and keeps it with the
answer, so a run resumed later builds the same prompt even if the lines have changed. The push
chain checks that this section still says what the code does.

**The program decides, not the model.** The helper's `confidence` is turned into one of three
treatments in code, before the prompt is built. The model is never shown the number. It is told
how far it can trust what it is given, in words, so the same confidence always gets the same
treatment and a test can prove it.

| The helper's answer | What the model is given about the company | How the email speaks |
|---|---|---|
| `confidence` of 0.7 or more | the description and every hint, as facts | It states what bears on the company's support work plainly. |
| `confidence` from 0.4 up to 0.7 | the description, and only `vertical` and `companyType`, as likely and not certain | It speaks as someone looking at the company from outside, and claims nothing specific beyond the description. |
| `confidence` under 0.4; or missing, below 0 or above 1 | the description alone | It works from the description and fills what that leaves out from what Raphie sees across businesses of that kind, never as a claim about this company. |

**Why three treatments.** The brief gives two anchors, 0.85 and 0.15, and says they must not be
treated alike. Its two example emails show two ways of speaking about a company. The first
states specifics as known ("the operational complexity that comes with US requirements"). The
second speaks from outside ("From the outside, ApexPay Gaming looks like the kind of business
where…"). The top treatment follows the first example, the middle one follows the second, and
the bottom one is for an answer the helper itself says it knows little about. A helper that
gives no answer at all, after the tool's retries, gets none of the three: no email is written.

**Why the specific hints need more confidence than the broad ones.** `vertical` and
`companyType` are broad: if they are slightly off, the email is still roughly right. The other
four (`operatingRegions`, `supportMotion`, `isCryptoRelated`, `kycAmlIntensity`) are specific
claims. Telling a company it handles crypto, or works under US rules, when it does not, is the
kind of error that marks a cold email as careless. So they are used only at the top.

**Where the hints come from by default.** Unless `HELPER_URL` names another helper, the hints
come from the tool's stand-in: a model invents them from the company's name, and the confidence
is drawn at random. A hint given to the writer as a fact at 0.7 or more is therefore not a
checked fact about the company, and the command says when the stand-in answered.

**What fills the gap when confidence is low.** The prompt carries a fixed background on Raphie
and the support work it does, written from Raphie's own published material, and working
knowledge of the sports betting industry and its vocabulary, written from research whose sources
are in `docs/betting-knowledge-sources.md`. With no hints to
rely on, the email draws on that: the kinds of request a business of this sort usually faces,
put as what Raphie sees across such businesses. The background is in the prompt at every
treatment, not only this one, and it tells the writer to use what it says about crypto only
when the company's description mentions crypto.

**Where the lines sit.** 0.7 and 0.4 are a judgement, not a measurement: the brief gives only
the two anchors. Each
line is a setting with that default, so it can be moved. A
confidence exactly on a line gets the treatment above it.

**How a hint is written for the model.** In plain words, not the helper's codes: `b2b_platform`
is "B2B platform", `high_volume` is "high volume", `true` is "yes", and a list is its items
joined by commas. A hint the helper did not return, or returned as `unknown` or as an empty list,
is left out with its label. If that leaves a treatment with no hint to give, as a middling
answer whose `vertical` and `companyType` are both `unknown` would, the model is told nothing
else is known, as at the bottom.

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

**The alignment score is a stub.** Once a draft has passed the rules, the program scores it
(`src/guards/alignment.ts`) and the email command shows the score after the email. It makes one
request to the embedding model, `text-embedding-3-small`, and returns two numbers with the
model's name:

- **tone alignment**: how much nearer the email's body is to the text of the tone asked for than
  to the text of the other tone (the first similarity minus the second; positive means nearer
  the tone asked for);
- **input-output correlation**: how near the body is to the company's details as the model was
  given them (higher means the email is about that company).

They are reported only: no email is ever rejected on them, and the six rules above are the only
things that reject a draft. When the embedding request fails, the email still goes out, with no
numbers and the reason. What they cannot tell: an embedding mostly measures what a text is about,
not how it sounds, so the tone number is a rough signal; and the correlation cannot catch an
invented fact or tell a detail used well from one repeated. Neither is read against a fixed bar.
The plan is in `plans/12-guards.md` and `plans/15-smoke-and-evals.md`.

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
confidence are made up for testing. The tool uses the stand-in by default. With more time, and a working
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

### Known gaps

These came out of code review during the build. None of them blocked a release, and each is
written down so it isn't lost.

- Two runs of the tool share one Postgres, and the first to finish stops it under the second.
  The second run no longer crashes, but its later queries fail. I would have each run count
  itself in and out, and stop the server only when the last one leaves.
- A resumed run reuses the stand-in's hints silently, and nothing stored with a run says its
  hints came from the stand-in or which scenario it played. `write-email` and `resume` say so
  on the terminal when they ask it; I would store it with the run too, so a made-up confidence
  can never be mistaken for a real one.

From the review of the email command:

- A model failure whose record also fails ends without the line saying how to resume.
- The brief says the email must include the company's name, why its space suits automation, a
  value proposition and a suggestion of a call. The prompt asks for all four, but no check on
  the finished draft looks for them, so a draft missing one would still be printed. Every
  stored smoke email and recorded run has them. I would add a check for each.
- No stored run shows the same input written in both tones side by side.
- A malformed embedding fails a run whose email had already passed, and a passed email waits
  on its alignment score, up to 60 seconds.
- The checkpoint tables skip the removal of secrets.
- Cleanups: the smoke suite repeats the model-handler wiring and a tone helper, the config module has grown to hold the smoke settings, and a
  few comments in the agent module describe an earlier state.
- Tests: the test that catches a forgotten database close adds 12 seconds to every run of the
  suite.

From the review of the email viewer and the one resume:

- `show-email` shortens a listed prompt before it removes secret values, so a key that crosses
  the cut would be shown in part, and a key since replaced in `.env` is not recognised in an
  old answer. I would remove first and shorten after.
- `write-email --resume` and `test-model --resume` are now refused as unknown options, without
  saying that the command is `resume <run key>`.
- A `resume --from` an earlier checkpoint that fails marks a run that had succeeded as failed,
  and `show-email` then no longer shows its answer, though the checkpoint is kept.
- The line saying how to resume leaves out `--helper-stub`, so a run resumed from a
  checkpoint before the helper was asked gets the scenario `HELPER_STUB` names, or `modelled`
  (or the address in `HELPER_URL`), not the scenario it was started with. Resumed
  from there, the helper is asked again and the treatment chosen afresh, so the prompt is the
  same as the first time only from the hints step on.
- An email run stopped before its first checkpoint ends `resume` in a stack trace, and
  `show-email` does the same for a failed run with no step left.
- A resumed call follows today's prompt-caching setting, not the one recorded.
- `email.txt` from step 3 of Getting started is not ignored by git.
- `Sir`, `Major`, `Miss` and `Rev.` are not known titles, so `Sir Ian McKellen` is greeted
  `Hi Sir,` and `Miss Piggy` is greeted `Hi Miss,`.
- `Jr` is taken for a leading title now that titles are known without their full stop, so
  `JR Ewing Smith` is greeted `Hi Ewing,`; it follows names and would be left out of the
  leading titles.
- The smoke suite's greeting check now shares the greeting's own rule, so it cannot catch
  that rule being wrong; only the named cases in the greeting's tests can.

From the review of the database and settings fixes:

- When the tool's Postgres fails to start and then fails to stop, the two failures are printed
  with a stack trace, not as one line for the person, and a failing close of the database can
  still hide the failure that came before it.
- Cleanups: the refusal of a low limit above a high one is written twice in the config module,
  the check of the stand-in's hold range returns a value nobody uses, and `.env.example` does
  not say that the shortest hold may not exceed the longest.

From the review of the stand-in as the default and the helper's failure ending the run:

- A run saved before this change, whose helper had failed, ends `resume` in a stack trace when
  its prompt is rebuilt. I would treat its missing hints as nothing else known.
- `show-email` shows a saved email without saying the stand-in supplied its hints, and so does
  `resume` from a checkpoint after the hints step.
- The prompt's background tells the writer to use what it says about crypto only when the
  company's description mentions crypto, which ignores a crypto hint the helper gave as fact.
  I would word it as the company dealing in crypto.
- `test-endpoint <a URL of your own>` now asks for the OpenAI key and starts a stand-in it does
  not use, and `write-email --help` with no key prints the missing-key line, not the usage.
- No test runs `write-email` with neither helper setting given, `.env.example` lacks
  `SMOKE_CASES_DIRECTORY`, the settings table's `HELPER_STUB` row leaves out `resume`, and the
  smoke report keeps a field nothing sets.

From the review of the stored email row:

- When storing the email fails after it was written, `write-email` ends with a stack trace
  and prints no email; `resume` recovers it. I would say so in one line with the resume command.
- A run that stops between storing its email and saving that step would store a second row
  when resumed.
- No test holds that `show-email` removes secret values from a stored email row, though it does.
- The lists of the email run's steps in step 6 of Getting started, in the commands table and in
  the agent's architecture page leave out the new `store` step.
- With no key set, `resume` with an unknown run key prints the missing-key line, and that line
  never says that the default stand-in is what needs the key.

From the review of the merge setting for plates and the decision log:

- The setting keeps both sides' lines and so can put back a line one branch deleted: a question
  one branch resolved can reappear in the Open table, and a line two branches both edited
  appears twice. I would have the push chain look, after gathering, for a number in both
  tables and for doubled lines, and leave `plans/TEMPLATE.md` out of the setting.
- A run that is killed leaves the tool's own Postgres holding the shared port, which blocks
  every other clone and worktree (OPEN-53 in `plans/90-open-questions.md`).

From the review of the joined fixes:

- Three recordings of the end-to-end suite had the row for the alignment score's embeddings
  request added by hand when that request began to be stored. I would record those cases
  again with a live model.
- A database failure while the embeddings request is being stored is reported as "no alignment
  score" and the run goes on without that call recorded. I would let it end the run.
- A model answer cut off in the middle of a key prints the part of the key that was held back,
  and a database address split just after its password prints the user and host. I would hold
  back the whole of a possible secret until it is known not to be one.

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

### The smoke suite

Left out on purpose, and what each would add:

- **Smoke suite cases that set the helper's answer.** Each case names one of the stand-in's
  scenarios, so the suite shows the high and the low confidence treatments. A case cannot yet
  give hints of its own or a confidence between the two. With that, the suite could show the
  low, middle and high confidence treatments side by side, and a draft that is rejected and
  rewritten.
- **A limit on the first pass of a smoke suite run.** The spending limit is judged from the
  calls already made, so nothing limits the first pass; the overspend is at most one pass. A
  starting estimate, given as a setting, would close that.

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
