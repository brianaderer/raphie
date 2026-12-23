# raphie

A command-line tool that writes one cold outreach email at a time, from Raphie to a company that
might benefit from customer service automation. It is a solution to Raphie's code challenge; the
brief is kept word for word in `docs/challenge-brief.md`.

**Where it stands:** the objective below is written down and the agent rules and checks are in
place. The tool itself is not built yet, so there are no steps to run it. This page gains them
with the code.

## Primary objective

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

The project is set up with `npm init`. The brief suggests Node's `readline` module for the
questions and requires the `openai` package for the model call.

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

## Configuration

```bash
git clone https://github.com/brianaderer/raphie.git
cd raphie
cp .env.example .env
```

The tool will read one secret, the OpenAI key, from that `.env` file in the root of the clone. Git
ignores the file. Open it and put the key after `OPENAI_API_KEY=`; a key comes from
https://platform.openai.com/api-keys. The other settings in the file are optional and can stay
commented out. Nothing reads this file until the tool is built, so this step can wait until then.

## With more time

Nothing recorded yet. Ideas are added here as the work turns them up.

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
| `docs/architecture/` | How the code is actually built, one document per module, starting at `docs/architecture/README.md` |

The check on each reply needs no setup inside a Claude Code session: `.claude/settings.json`
turns it on. The check before a push is git's own hook and must be turned on once per clone,
as below. Until then no push from the clone is checked, an agent's included; a Claude Code session
started there is told so. The checks and their tests need `git` 2.36 or newer (`git --version`
prints yours), `bash` and `python3` on the machine, and nothing else.

To turn on the check that runs before a push, once per clone, from its root:

```bash
git config core.hooksPath .githooks
```

This prints nothing. To confirm the setting:

```bash
git config core.hooksPath
```

You should see `.githooks`. From then on, `git push` is refused with a list of commits while it
holds code that has not been documented and reviewed (`AGENTS.md`, rule 12). A refused push
prints these four lines, with one line for each commit held back, and then git's own line saying
it failed to push:

```
pre-push: these commits have not been through the push chain:
  43abb14
Run /push-chain in an agent session (or: claude -p "/push-chain"), then push again.
To push without it, once: SKIP_PUSH_CHAIN=1 git push ...
```

A push that holds only documentation or commits already reviewed goes through silently: the check
prints nothing and git pushes as usual.

To see the refusal without sending anything, add `--dry-run` to the push. On a new branch git
wants `git push -u origin <branch>`; a bare `git push` stops earlier, with git's own message about
a missing upstream. The one-push skip shown in the message is for the repository's owner only.

Clearing a refusal means running the push chain, which needs Claude Code installed and signed in.
How far it goes depends on how it is started:

- **`/push-chain` typed by the owner goes all the way to GitHub.** It gathers the finished branches
  into one release branch, builds and tests it, documents and reviews it, pushes it to `main`,
  watches the run on GitHub and checks a fresh clone. No second `git push` is needed. It also
  needs GitHub's `gh` tool, signed in, and the right to push to this repository. Do not type it
  only to clear a refusal.
- **`/push-chain <from>..<to>`**, for example `/push-chain origin/main..HEAD`, documents and reviews
  those commits, records the result and pushes nothing. The same holds when an agent starts the
  chain itself. Then push again.

To run every test of these checks and scripts, from the root of the clone:

```bash
tests/run-all.sh
```

It runs three test files, takes about half a minute, and needs no network. You should see:

- one `ok` line for each check on what runs before a push and on the push chain's scripts, ending in `all tests passed`;
- then, for the check on each reply and again for the script that reads other sessions, a row of
  dots, a line starting `Ran` with the number of tests, and `OK`;
- `every test suite passed` on the last line. If anything failed, the last line says how many test
  suites failed instead.

A line starting `==` names each test file before its output; that file can be run on its own by
typing what follows the `==`. The tests build throwaway git repositories under `.test-tmp/`, which
git ignores, and remove them afterwards.
