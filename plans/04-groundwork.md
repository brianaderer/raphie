# 04 — Groundwork

[← Index](00-index.md) · [01 Requester](01-requester.md) · [02 Command line](02-command-line.md) · [03 Request log](03-request-log.md) · [Open questions](90-open-questions.md)

## Goal

The project every module is built in: the language, how it is run, checked and tested, how its
one secret is read, and what a reviewer must have installed. It is built first, so that plates
01 to 03 each begin with a failing test and nothing else.

The language is TypeScript on Node.js.

The brief asks for a Node.js application started with `npm init` and judges "clean and
well-organized code". The person who judges it clones the repository and runs it, so the fewer
steps between the clone and a working command, the better.

## Flow

```mermaid
flowchart TD
  A[fresh clone] --> B{is Node at or above the required version?}
  B -- "no" --> B2[npm warns which version is needed; the README says the same]
  B -- "yes" --> C{which start-up}
  C -- "developing" --> D1[npm install: everything, tools included]
  D1 --> D2[copy .env.example to .env and add the key]
  D2 --> D3[npm run dev: tests and type check re-run on every save]
  D3 --> D4[npm run cli: runs the TypeScript source as it stands]
  C -- "live install" --> L1[npm ci: exactly what the lockfile names]
  L1 --> L2[copy .env.example to .env and add the key]
  L2 --> L3[npm run build: compile to JavaScript in dist/]
  L3 -- "a type error" --> LX[the build fails and names the file and line; nothing is run]
  L3 --> L4[npm start: Node runs the compiled program]
  D4 --> K{does the command need the key, and is it set?}
  L4 --> K
  K -- "needs it, missing" --> X[one line saying which name is missing and in which file; exit 2. The value is never printed]
  K -- "set, or not needed" --> G[the command runs]
```

## Data model

No data. The parts of the project:

| Part | Choice |
|---|---|
| Language | TypeScript on Node.js, all of it, `enum` included (decided) |
| Node version | 24 or later (decided), the current long-term release line that every tool here supports; `package.json` (`engines`) says `>=24` and `.nvmrc` says `24` |
| Modules | ES modules (`"type": "module"`) *(proposed)* |
| Running while developing | `tsx` (4.23.16) runs the source directly *(proposed)* |
| Running a live install | the compiler writes JavaScript to `dist/`, and Node runs that *(proposed)* |
| Type checking | `typescript` (7.1.2) with `@types/node`, strict |
| Tests | `vitest` (5.1.2) (decided), with `@vitest/coverage-v8` for coverage *(proposed)* |
| Lint and format | Biome (decided) |
| Several watchers in one terminal | `concurrently` (10.1.0) *(proposed)* |
| Layout | `src/<module>/` and `tests/<module>/`, one folder per module *(proposed)* |
| Dependencies | versions pinned exactly; `package-lock.json` committed *(proposed)* |
| Secret | `OPENAI_API_KEY`, in `.env`, read through one configuration module |
| Reading `.env` | `dotenv`, called only in `src/config/`; a variable already set in the environment wins over the file, so a limit can be changed for one run *(proposed)* |
| Other settings | the requester's four limits (plate 01), and the log's folder and least level (plate 03), each optional with a default, read through the same module and listed, commented out, in `.env.example` |
| Ignored by git | `.env`, `node_modules/`, `dist/`, `coverage/`, `logs/` (plate 03), `data/` (plate 09) |
| Checks on every push | decided; see [05 Continuous integration](05-continuous-integration.md) |

Packages are chosen as the best available for the job; avoiding a dependency is not counted in
an option's favour (decided).

Measured on this machine, 2026-12-23 (Node 23.10.0), in a throwaway folder, all VERIFIED: a file
using an `enum` ran under `tsx`; a `vitest` test of that enum passed; the compiler built the
same files to `dist/` and Node ran the result with the same output; the compiler failed a wrong
type with exit code 2.

## Continuous testing while developing

All of TypeScript is available while developing (decided). The arrangement below is
*(proposed)*.

Three things are watched, because each catches what the others cannot, and each is fastest at
its own job:

| What runs | On each save it | Why it is separate |
|---|---|---|
| `vitest` in watch mode | re-runs only the tests that reach the changed file | it follows the imports, so it knows which tests a change can affect |
| the compiler in watch mode, writing nothing | re-checks types across the whole project | `vitest` and `tsx` both run TypeScript without checking its types; only the compiler does |
| Biome | is run by the editor on save, and again in the full check | style and common mistakes |

`npm run dev` starts the first two together in one terminal (decided), each told to watch, and
keeps them running until Ctrl-C. A prompt is a Markdown file the program reads at run time, not a
module a test imports, so saving one under `src/` re-runs every test *(proposed)*;
`vitest.config.ts` says so. `npm run dev` does not run the tool itself: that is `npm run cli`.
Nothing is compiled to disk while
developing: `tsx` and `vitest` each turn the TypeScript into JavaScript in memory, so there is no
second copy of the code to go stale, and enums and every other feature work.

The same checks then run whole, twice more, with nothing watched: before a push leaves the laptop
and on GitHub (plate 05). `npm run check` is that one command: lint, type check, every test with
coverage, and the build.

## Start-up, for the README

These steps are now in `README.md`, each with what the reader should see, and that page is the one
to follow. The commands are *(proposed)*.

**To develop**

```bash
npm install                 # everything, tools included
cp .env.example .env        # then put the key after OPENAI_API_KEY=
npm run dev                 # tests and type check, re-run on every save; Ctrl-C to stop
npm run cli -- <command>    # run the tool from source
npm run check               # what a push runs; GitHub also runs tests/run-all.sh
```

**To install and run it live**

```bash
npm ci --include=dev        # exactly the versions in the lockfile; the build needs the compiler
cp .env.example .env        # then put the key after OPENAI_API_KEY=
npm run build               # compile to dist/
npm start -- <command>      # run the compiled tool
```

The live path runs plain JavaScript on Node with no development tool in the way, which is what a
person judging the work, or a server, should run. `npm start` builds first when `dist/` is missing or older than
`src/`, so stale code is never run *(proposed)*.

## Edge contracts

**The project to its configuration.** One module, `src/config/`, is the only code that reads the
environment. It offers the settings and the key separately: the key is checked only when a
command asks for it, so `test-endpoint` and the tests run without one. A missing key, or a setting
that is not a whole number above zero, raises an error naming the variable. It never prints
or logs a secret's value, only its length (`AGENTS.md`, rule 8).

**Source and tests are compiled differently on purpose.** The build compiles `src/` only; tests
are never in `dist/`.

**The push chain.** VERIFIED: `.claude/hooks/is-skippable-commit.sh` treats only documentation as
needing no chain, and `.claude/hooks/has-source-changes.sh` counts `.ts` files as source for the
clean-code review, so TypeScript commits go through both with no change.

## Tests

Written first, with `vitest`.

- `tests/config/config.test.ts`: a command that needs no key runs without one; each of the
  requester's limits is read from its variable, and a value that is not a whole number above zero
  is refused by name; a variable already set wins over `.env`; a missing key raises an error that names `OPENAI_API_KEY` and
  the file; the error and the logs never hold the key's value; a present key is returned.
- `tests/groundwork/scripts.test.ts`: a file with a wrong type makes `npm run typecheck` exit
  non-zero, proving the check is real and not a script that always passes; `npm run build`
  followed by `npm start` runs the compiled tool; `npm start` with no `dist/` builds first. These
  work in a temporary copy of the project, so they cannot disturb other tests or `npm run dev`.
- `tests/groundwork/dev-script.test.ts`: in such a copy, `npm run dev` runs the tests again when a
  source file is saved and when a prompt's Markdown file is saved, checks the types again when a
  source file is saved, and, when npm alone is told to stop, the tests' Postgres stops too.
- The `test-boot` skill, on a fresh clone, once for each start-up: every command in the README
  does what it says.

## Rollout

1. `npm init`, the compiler settings, the scripts, the configuration module with its tests, and
   an entry file, `src/cli.ts`, that prints the usage line and exits 2, so there is something to
   build and start before plate 02 adds a command.
2. The README's install and run steps, then the boot test from a fresh clone.
3. The workflow on GitHub (plate 05), checked by its first run on a push.

## Open in this plan

The choices marked *(proposed)* follow from the decisions below and await sign-off.

## Decided

- 2026-12-23: `npm run dev` watches: it runs the tests and the type check again on every save
  until it is stopped. This closes OPEN-18.
- 2026-12-23: Node 24 or later is required. This replaces "22.18 or later": the test tool does not support
  Node 23 or 25, and npm on Node 23 failed to install this project's packages at all.
- 2026-12-23: Two start-ups are documented, one for developing and one for a live install; they are written
  here first and move to `README.md` once settled.
- 2026-12-23: Packages are chosen on merit alone. Avoiding a dependency is never a reason to prefer an option.
- 2026-12-23: The test tool is `vitest`.
- 2026-12-23: All of TypeScript is used, `enum` included, so running `.ts` files directly in Node, which
  cannot support it, is ruled out.
- 2026-12-23: Node 22.18 or later is required *(superseded, see above)*; Biome does lint and format; the
  checks also run on GitHub.
- 2026-12-23: The language is TypeScript.

## Change log

- 2026-12-23: `npm run dev` replaces the shell npm starts it in (`exec`), so that stopping npm
  alone reaches the test tool and its Postgres on Linux, where that shell does not pass a stop
  on. Found by the run on GitHub and reproduced in a Linux container. The script's tests now
  match its output without colour codes, which GitHub's machines print.
- 2026-12-24: Marked as built on the owner's instruction. Checked: `package.json` holds the scripts, `src/config/` reads every setting and the key, and `npm run check` (lint, type check, tests, build) exits 0. OPEN-18, `npm run dev` not watching, stays open. Items marked proposed in this plate were built as written and stand as built.
What changed in this plate or in the build of it, newest first.

- 2026-12-23: Built: `npm run dev` watches. The `dev` script tells the test tool to watch
  (`vitest --watch`), which it did not do when started by `concurrently` without a terminal, and
  `vitest.config.ts` re-runs every test when a Markdown file under `src/` is saved. The README
  says what `npm run dev` shows and how to stop it, and no longer gives two separate watch
  commands. The tests are in `tests/groundwork/dev-script.test.ts`; the copy of the project they
  share with `tests/groundwork/scripts.test.ts` moved to `tests/support/project-copy.ts`.
- 2026-12-23: The settings that are whole numbers read only when set (the requester's limits, a
  provider's, the helper mock's hold) go through one function, `readWholeNumbersThatAreSet` in
  `src/config/config.ts`, where the same code stood twice (`0a2b514`). No behaviour changed;
  `tests/config/config.test.ts` passes unchanged.
- 2026-12-23: Built since the last entry: `npm ci` also installs a Postgres, git ignores `data/`, and
  `npm run database:migration` writes a migration (`03505c0`, `plans/09-database.md`); `npm run build`
  also copies the prompts into `dist/`, through `scripts/copy-prompts.js` (`742cfa6`); and Biome
  leaves Markdown under `src/` alone (`da0a583`, `plans/05-continuous-integration.md`). The tests in
  `tests/groundwork/` and `tests/config/config.test.ts` pass. `npm run dev` is still as OPEN-18 says.
- 2026-12-23: Built (`660890c`): the configuration module refuses a key that is not one line without
  spaces, and an address that carries a name and password, without repeating either. It also gives
  the log the values it must hide. The tests are in `tests/config/config.test.ts` and pass.
- 2026-12-23: The README names the supported Node versions exactly: 24, or 26 or later, because the test
  tool does not support 25 (`e41042d`). The decision and the project's settings are unchanged.
- 2026-12-23: The start-up steps moved to `README.md`. `npm run dev` does not watch as this plate
  describes (OPEN-18), so the README gives the two watch commands to run in its place.
- 2026-12-23: Built (`010924e`): the project and its scripts, Node 24 in `.nvmrc` and `engines`, the
  configuration module, and `npm start` compiling when `dist/` is missing or older than `src/`. The
  tests in `tests/config/config.test.ts` and `tests/groundwork/scripts.test.ts` exist and pass. The
  boot test from a fresh clone, and the workflow's first run on GitHub, remain.
- 2026-12-23: Node requirement changed to 24 or later (OPEN-7).
- 2026-12-23: From a consistency review: the key is checked only when a command needs it; `.env` is read by `dotenv` inside `src/config/`; a stale `dist/` is rebuilt; the live install keeps development packages so it can build; the script tests work in a temporary copy; an entry file added to the first step; unruled choices marked as proposed.
- 2026-12-23: The requester's four limits added to the settings the configuration module reads.
- 2026-12-23: All of TypeScript, `vitest`, and choosing packages on merit recorded as rulings. Added the continuous testing strategy and the two start-ups (developing, live install). Running `.ts` files directly in Node dropped in favour of `tsx` while developing and a compiled build for a live install.
- 2026-12-23: Node version, lint tool and checks on GitHub marked decided; the test runner left as proposed.
- 2026-12-23: Plate written.
