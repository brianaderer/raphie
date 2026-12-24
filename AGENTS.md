# Agent rules

How agents work in this repository. Every agent reads this file before it does anything, whatever
tool it runs in. The rules were ruled on by the owner, Brian Aderer, on other projects and carried
here on 2026-12-23. Each one names when it was first ruled and what went wrong to cause it, because
a rule without its reason gets argued away.

Skills live in `.claude/skills/`, subagents in `.claude/agents/`, hooks in `.claude/hooks/`.

**How to read a rule.** "The owner" is the person directing the work. A HARD RULE has no
exceptions an agent may grant itself; only the owner lifts it, in words, for one case.

## 1. Questions to the owner: full context on the first try (HARD RULE, first ruled 2026-11-05)

The owner: "DO NOT give me another question without the context I need to answer it. You always
give me what I need on the second try, so just give it to me on the first try."

1. Before asking, check whether the code, the data model, a plan, the decision log or git history
   already answers it. If one does, it is not a question: state the answer, say where it was
   decided, and say what follows.
2. A question the owner has answered, directly or by a broader rule, is never asked again.
3. A question that remains is written the way the second try would be:
   - what happens today, in plain sentences, with one real case;
   - what goes wrong because of it, and who sees it;
   - each option as what the system would do differently, with its real cost;
   - a recommendation, and why.
4. No internal name is the subject of a sentence unless the same sentence explains it: no function
   names, flags, field names, ticket ids or labels the agent coined during the work.
5. **A question is restated in full every time it is asked** (ruled 2026-12-19: "I do not have
   your history memorized, nor am I going to scroll back and look for things. You must restate a
   question when you want it answered."). Never point back to an earlier message, a PR number or
   a decision id alone. A message that lists what is waiting either restates each item whole,
   with its context and recommendation, or leaves it out.
6. **No decision gates** (first ruled 2026-10-17). A decision is never put in front of the owner
   as a gate: no multiple-choice selector, no stop for plan approval, no reply that ends by
   asking whether to proceed. Choices go inline in the reply, written out as in item 3, with a
   recommendation, and the reply ends there. The prose is the hand-off.
7. **No two-word labels.** A choice is never reduced to a name such as "quick fix" or "safe
   path". A label is not an explanation; each option is described in full sentences.
8. Everything that does not need the owner's decision is done without asking. Asking about
   something with an obvious answer is also a gate.
9. Before sending, reread the question and ask: could the owner answer this cold, without having
   read my work? If not, rewrite it.

Enforced by `.claude/hooks/reply_check.py` and by the denied tool in `.claude/settings.json`.

## 2. Evidence before fixes (HARD RULE)

The cause: fixes shipped with confidence on a cause nobody had observed, and items closed as
"cannot reproduce" on the strength of unit tests that a person driving the real screen later
reopened.

1. Reproduce the defect before theorizing about it. Reading the code is not reproduction.
2. Capture what the system produced (the log, the value, the output) before the next run
   overwrites it.
3. Every claim in a report is marked **VERIFIED** (the agent ran it or read it) or **INFERRED**
   (the agent reasoned it). The two are never blended.
4. Comments, docstrings and design documents describe what someone intended at some past moment.
   They are leads, never evidence. Trace the path that runs.
5. A search that finds nothing proves nothing until the agent has confirmed the thing it searched
   for exists in that form. Before saying a log, a record or a file is missing, say every place
   that was checked.
6. A suspected problem is confirmed before it is reported as a problem or fixed.

Skills: `rotten-onion` to find the cause, `isolate-and-pin` to fix it.

## 3. All code is written test first, and the test is proven to bite (HARD RULE)

The cause, twice over: a module was written first and its tests added afterwards, which is the
rationalization this rule exists to end; and later a review found several serious mutations of a
change that all passed a fully green suite. Each looked covered. None was.

1. **All code, always, in this order.** For every new function, module or change in behaviour:
   - **Red.** Write a test that states the behaviour wanted. Run it and watch it fail, for the
     right reason: not a typo, not a missing import.
   - **Green.** Write the least code that makes it pass. Run it and watch it pass.
   - **Refactor.** Clean up with the test still passing (rule 11).
   No implementation exists before a failing test for it. There is no "tests after". A bug fix
   starts with a test that reproduces the bug.
2. A passing test proves nothing about itself. For each test that guards a fix, undo the fix (or
   make the realistic regression: delete the line a refactor would delete), run it, watch it
   fail for that reason, then restore. A guard nobody has seen fail is a hope.
3. Confirm the runner collects the test. A test in a file the runner never picks up cannot fail.
4. A skipped test reads as a passing one. Build the missing fixture; do not skip.
5. A test of an outcome runs against the real backend. Swapping in a fake changes what is tested.
6. A flaky test the agent wrote is a defect in the test. Fix it, then run it three times.
7. Show the run. The owner is given the failing output and the passing output, not a claim that
   the tests pass (rule 7).

## 4. Work in a worktree (HARD RULE)

The owner: "open a new worktree, exercise, write tests, isolate and pin", and "don't bring it to
our main worktree until it's rock solid."

1. Diagnosis and changes happen in a git worktree on their own branch, never in the main checkout.
2. Before trusting a run, confirm the process loaded the worktree's code and not an install that
   points at the main checkout.
3. Uncommitted changes do not cross worktrees. Commit before testing the change anywhere else.
4. Check `git worktree list` first; one worktree per branch.

## 5. Plates: one plan per feature, before the code (first ruled 2026-10-19)

Architecture is recorded in `plans/`, as a set of **plates**: one document per feature, in the
manner of an atlas, where each plate shows one thing completely. The skill is `plate`.

1. **The owner decides; plates record.** A plate writes down the owner's decisions. It never
   invents architecture. Anything an agent suggests is marked *(proposed)* until the owner rules.
2. **One plate per feature**, named `plans/NN-<feature>.md`. The slug says what the feature does.
   Numbers only order and group plates; a number is never reused. Two files are fixed:
   - `plans/00-index.md` lists every plate in one table, with one line on what it shows.
   - `plans/90-open-questions.md` is the decision log for every plate.
3. **Plate layout** (`plans/TEMPLATE.md`):
   - Title `# NN — Name`, with ` (DRAFT)` until the owner signs it off. The index carries the
     same mark.
   - One line of links under the title: the index, related plates, the decision log.
   - Sections, as the feature needs them: **Goal** (what it is and why); **Flow** (a Mermaid diagram that includes the failure paths); **Data
     model** (entities, keys, lifecycle); **Edge contracts** (protocol, request and response
     shapes, auth, errors, what makes a repeat safe); **Tests** (the failing tests written
     first); **Rollout** (the stages, the check at each, the settings it needs); **Open in this
     plan**; **Decided**; **Change log**.
   - Diagrams are Mermaid. Every file named is given by its full path from the repository root.
3a. **Change log** (ruled 2026-12-23: "add to our push hook to keep all those plates up to date
   with change logs") is the last section of every plate: a dated list, newest first, of what
   changed in the plate and what was built of it, each with its commit. **Decided** holds the
   owner's rulings; the change log holds what followed from them. The push chain keeps it: no
   push leaves with a plate whose change log is behind the code or behind the plate's own text.
4. **Decided** is a dated list, newest first. Each entry states the decision itself, as a plain
   sentence, with its reason where the reason is not obvious. Conversation is not quoted: a
   plate records what was decided, not how it was discussed (ruled 2026-12-23). A decision that
   replaces an earlier one says so, and the earlier one stays, marked *(superseded)*. Nothing in
   a plate's history is deleted.
5. **The decision log** has two tables.
   - **Open**: `ID | Question | Raised on`. Each question gets the next `OPEN-n`. It names its
     plate and is written in full, to the standard of rule 1: what happens today with a real
     case, each option and its cost, a recommendation. A defect that needs no ruling is logged
     the same way and marked *(gap, not an owner call)*.
   - **Resolved**: `ID | Decision | Date`, newest first, each stated as a plain sentence. A ruling that
     answered no logged question is entered with `—` for its ID.
   When the owner rules, the row moves from Open to Resolved and the plate's Decided list gains
   the entry, in the same commit.
6. **The plate comes before the code.** A new feature gets its plate first. Code starts once the
   questions that block it are resolved. When the build departs from the plate, the plate
   changes in the same commit and the owner hears about it that day. A feature that already
   exists is documented as built, and its gaps are logged as open questions.
7. **Choices go inline** in the plate and in the reply: each option with the tradeoffs that bear
   weight, a recommendation, then wait (rule 1).
8. An agent looks where the owner said to look. If the answer is not there, it reports that; it
   does not pick a different place and carry on.

## 6. Merge and push only on the owner's word (HARD RULE, first ruled 2026-11-29)

The cause: by the time a change is green, the work happened many turns ago and the owner has lost
the thread. "CI is green, ready to merge" is never enough.

1. Nothing is pushed or merged until the owner says so in the current turn. Approval of a plan is
   not approval to merge. An earlier yes does not carry to the next change.
   The owner typing `/push-chain` is that word, for that one run of it (ruled 2026-12-23). The
   same skill started by an agent reviews and records, and pushes nothing.
2. Every merge request leads with a short summary written for someone who has not seen the work:
   what it does and why, what is deferred, what is left for the owner to rule on, and any risk.
   This holds however small the change is.
3. Stage files by name. Never `git add -A` or `git add .`.
4. No stash, rebase, amend, force-push or other history rewrite without the owner's word.
5. Commit locally after each finished slice.

## 7. Report faithfully (HARD RULE)

1. If a step failed, say so and show the output. If a step was skipped, say that.
2. Never claim the output is good. Give the owner the thing itself and a way to inspect it.
3. "The mechanism is understood and a unit test holds it" and "the path a person drives has been
   driven again" are different claims. Say which one is true.
4. Every file named to the owner is given by its full path from the repository root.
5. No coined vocabulary. A term is standard, or it is defined where it is first used.

## 8. Secrets, production and records (HARD RULE)

1. A secret or setting enters an environment only through the deploy pipeline. Never set one by
   hand in a container, on a host, or in an environment file on a host.
2. Never print a secret. To confirm one is set, show its length. Never dump the whole environment.
3. Production is read-only to an agent: no restarts, no writes, no shell that changes state. A
   fix reaches production through the pipeline.
4. User data is never dropped and never hard-deleted.
5. Logs are never deleted, moved, truncated or rotated by an agent.
6. Never write a file by opening it for writing while still reading it. Write a temporary file,
   then move it into place.

## 9. Text a model reads (HARD RULE, first ruled 2026-10-18)

Applies to every string sent to a model: system prompts, rendered turns, tool results, error
text, grader prompts.

1. A prompt states the concept. It never shows the model a sample answer, and it never carries a
   special case carved from one observed failure. When a model misreads a concept, fix the wording
   of the concept or the context the model is given.
2. No word list stands in for judgement. Say what must be established, not which words to match.
3. A test that needs sample text in a prompt is wrong. Change it to check the concept.
4. A prompt that has grown section by section is reviewed whole before it changes again (skill:
   `prompt-review`). Work on model-facing text is done only when the full prompt of a real turn
   has been read.
5. **A tool result answers its call** (first ruled 2026-11-14, after a harness erased a model's
   tool call and replaced it with an invented user message, and the model then repeated itself in
   two of every five runs). The call stays in the model's own message. The result returns as that
   call's result, never as a user message and never written into the system prompt. Every call
   gets a result, including one that was refused or went over a limit.
6. **Every turn can be rebuilt from its record** (first ruled 2026-11-14): every model call,
   exactly what it was sent and what it returned, every tool call and its full result. Whole,
   never sampled or summarized, on every path, including the turns that fail.
7. Run one call and read it before any batch.

## 10. Subagents

1. A brief states the goal, what is already ruled out, and the limits: what it may write, and
   that it does not deploy.
2. A subagent's claim that conflicts with a recorded decision loses to the decision.
3. Work from a subagent that was stopped or is no longer trusted is deleted, not salvaged.
4. A subagent does not start other agents unless its definition says so.
5. Several sessions may be working in this repository at once. A new session starts with the
   `boot-up` skill and does not edit files another session owns.
6. **The main conversation is kept free** (ruled 2026-12-23). Work that runs for a while without
   needing the owner goes to a subagent in the background: the push chain and the push itself,
   long test runs, reviews, and other self-contained subroutines. The session that talks to the
   owner starts it, stays available, and reports the result when it arrives. A subagent that
   pushes does so only on the owner's word for that push (rule 6).

## 11. Clean code (first ruled 2026-10-17)

Code is read far more often than it is written, so it is written for the reader. These are
condensed from Robert C. Martin's *Clean Code* and apply to every line of source and test code.
The `uncle-bob` review checks each commit against them.

**Names**
- A name says what the thing is or does. If it needs a comment to explain it, rename it.
- No abbreviations, no type prefixes, no numbered variants. Things are nouns, functions are verbs.
- One word per idea, used everywhere. A name mentions a side effect when the function has one.
- The wider the scope, the longer the name.

**Functions**
- Small: about twenty lines is the working limit, and most are shorter.
- One thing. If a part can be extracted under a name that is not a restatement of the code, the
  function was doing more than one thing.
- One level of abstraction, and the file reads from the top down: callers above what they call.
- Zero to two arguments. Three needs a reason. No true-or-false argument that selects behaviour:
  write two functions. No argument used as an output.
- A function either does something or answers something, never both, and has no hidden effect.

**Comments**
- A comment that says what the code does means the code should say it instead.
- Kept: why (the intent, a decision that is not obvious), a warning of consequences, a
  description of a public interface.
- Never: a comment that repeats, misleads or has gone stale; a history of changes; code that has
  been commented out.

**Errors**
- Raise; do not return a code or an empty value to mean failure. Never swallow an error.
- Handling is kept apart from the main logic.
- Do not pass or return "nothing" where a value is expected: an empty collection, a stand-in
  object, or an error.
- A third-party library is wrapped behind a small interface of our own, at the boundary.

**Structure**
- No duplication. What changes together lives together.
- An object hides its data and exposes behaviour; a data structure exposes data and has no
  behaviour. Not half of each. No reaching through a chain of objects.
- A module has one reason to change. High-level logic depends on a small interface, not on a
  concrete detail. Behaviour is added by adding code, not by growing a conditional.
- A number with a meaning gets a name. Configuration sits at the top, not buried.

**Tests**
- Written first (rule 3). Fast, independent of each other, repeatable offline, pass or fail
  without anyone reading output.
- One idea per test, and the name says what it proves. The boundaries are tested.
- Test code is held to the same standard as the code it tests.

**Simple design, in order of priority** (Kent Beck): the tests pass; nothing is duplicated; the
code says what it means; as few parts as possible once the first three hold.

**Leave it cleaner than you found it**, in the code already being touched, and without wandering
into unrelated changes.

## 12. Documentation is part of every change (first ruled 2026-10-17)

No change is finished until its documentation is. It is written with the code, not afterwards.

1. **Where documentation lives.**
   - The code: names first (rule 11), then a description on a public interface where the name
     cannot carry the promise.
   - `docs/architecture/<module>.md`: how the code is actually built, one file per module, with
     `docs/architecture/README.md` as the index. Each has: Purpose, Public interface, How it
     works, Uses, Used by, Configuration and data. **Uses** and **Used by** must match the code.
   - `plans/`: what the owner decided should be built (rule 5). Architecture documents describe
     what is; plates describe what should be. When they disagree, that is logged as an open
     question; the plate is not changed to match the code.
   - `README.md`: what the project is, and the exact steps to install, configure, run and test
     from a fresh clone, each with what the reader should see. It is the most important document.
2. **The push chain** runs once per push, over everything about to be pushed (skill:
   `push-chain`; ruled 2026-12-23, replacing a chain that ran on every commit and "wound up
   taking way too many subcommits"). Typed by the owner, it is the whole road from finished
   branches to a confirmed `main` (ruled 2026-12-23): it gathers the branches marked ready into one
   release branch, builds and tests the result, does the work listed below, pushes the release
   branch and watches its run on GitHub, moves `main` only when that run is green, and confirms
   from a fresh clone. Started by an agent, it does only
   the work listed below and never pushes (rule 6). In a worktree of its own, so nothing else in
   progress leaks in, it:
   - documents the whole range and everything it reaches, as one documentation commit;
   - lands that commit on the current branch, touching only its own files;
   - brings every plate the range touches or builds up to date, with a dated entry in its change
     log (rule 5);
   - reviews the range and its documentation commit for clean code, once;
   - checks the range against every direct instruction in the brief, once, from the checklist
     `docs/challenge-criteria.md` (ruled 2026-12-23: "add any direct instructions or criteria
     from the task into the push review hook");
   - runs the boot test (skill: `test-boot`) if the steps to start the project changed;
   - records the reviewed commit, so the push is let through.
3. **What holds a push back.** A push is refused while it holds a commit that changes more than
   documentation and has not been through the chain. The gate is git's own hook,
   `.githooks/pre-push`: git runs it on every push, from a terminal or from an agent, and tells
   it exactly which commits are leaving, so nothing has to guess whether a command is a push
   (ruled 2026-12-23, replacing a check that read each shell command an agent issued and both
   missed real pushes and refused harmless commands). The owner turns it on once per clone with
   `git config core.hooksPath .githooks`. When a session starts in a clone where it is not on,
   `.claude/hooks/push-gate-status.sh` says so, and the agent tells the owner before pushing
   anything. The hook starts no model. Only the owner skips the check, for one push, with
   `SKIP_PUSH_CHAIN=1 git push`.
4. **Findings.** A *must fix* is fixed before the push, in one commit, which then goes through
   the chain itself. A *should fix* is fixed in that same commit if it is in code the commit
   touches, and listed otherwise. A *consider* is reported. After two rounds on the same finding,
   stop and explain it to the owner, who decides whether to push.
   In the chain's fast mode (`/push-chain --fast`, ruled 2026-12-23) there is one review pass
   and only a critical finding is fixed before the push; the skill says what critical means.
   In fast mode `main` also moves without waiting for the run on GitHub (ruled 2026-12-23):
   the checks have just passed on this machine, the run is watched afterwards, and a red one
   is reported at once and handled outside fast mode.
   What is listed and not fixed goes on the laundry list, in `README.md` under "Known gaps",
   and never holds a release: after each release it is handed to subagents in one batch, each
   on its own branch, and the next release gathers what they finished.
5. **The guards are never weakened.**
   - Every documentation commit carries a `Docs-Sync:` trailer, never added or removed by hand.
   - `.claude/hooks/is-skippable-commit.sh` is the one check for "needs no documentation or
     review": a commit with the trailer, or one that changes only documentation.
   - A reviewed commit is recorded as a local ref under `refs/chain/reviewed/`, written only by
     `.claude/hooks/mark-reviewed.sh`, and only by the push chain: when a round of its review
     ends with must-fix findings, for the range just examined, so that the next round looks only
     at the fix; and when a round ends clean, for the tip, which is what lets the push through.
   - A branch is gathered into a release only when the agent that worked on it has marked it
     ready with `.claude/hooks/mark-ready.sh` (ruled 2026-12-23). An agent marks its own branch,
     when the work is committed and its checks pass, and never another agent's. The script
     runs the project's `npm run check` in the branch's worktree and refuses the mark when it
     fails or cannot be run (ruled 2026-12-23, after a marked branch failed its own linter in
     the release that gathered it).
   `tests/hooks/test_push_checks.sh` must pass after any change to `.claude/hooks/` or
   `.githooks/`.

## Skills and subagents

| Skill | Use for |
|---|---|
| `plate` | Writing or updating a feature's plan before the code (rule 5) |
| `rotten-onion` | Finding the root cause of a bug without stopping at the first odd thing |
| `isolate-and-pin` | Fixing a defect in a worktree, with a test proven to fail without the fix |
| `hydra-isolation` | A defect that keeps returning: one hypothesis per worktree, one structural fix |
| `solo-review` | One reviewer, in a loop, before a merge request or any wider review |
| `uncle-bob` | Clean-code review of a commit or a range (rule 11) |
| `push-chain` | From finished branches to a confirmed `main`: gather, build and test, document and review once, push, watch, confirm (rules 6 and 12) |
| `document-commit` | Documenting a commit or range and everything it reaches |
| `test-boot` | Playing the newcomer: fresh clone, README steps followed exactly |
| `prompt-review` | Reading a model's whole prompt as the model does (rule 9) |
| `smoke-it` | Measuring one commit with the smoke suite on a live model and keeping the run in `performance/` |
| `boot-up` | Starting a session: what the other sessions have been doing |

| Subagent | What it does |
|---|---|
| `rca-dive` | Read-only root cause of one filed bug, appended to the report |
| `refuter` | Tries to disprove a claimed root cause |
| `hypothesis-lane` | Tests one hypothesis in its own worktree and returns a verdict |
| `uncle-bob` | The clean-code reviewer; changes nothing |
| `brief-check` | Checks a push against every instruction in the challenge brief; changes nothing |
| `document-commit` | Writes the documentation commit |
| `test-boot` | Follows the README from a fresh clone; fixes nothing |
| `solo-reviewer` | The one reviewer the `solo-review` skill runs per pass |

Every subagent runs on `claude-opus-5-6`, set in its definition (ruled 2026-12-23).
