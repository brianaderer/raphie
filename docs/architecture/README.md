# Architecture

How the code in this repository is actually built, one document per module (`AGENTS.md`, rule 12).
These documents describe what is. What the owner decided should be built is in `plans/`; where
the two disagree, the difference is logged in `plans/90-open-questions.md`.

The repository holds no product code yet. The only code that runs is the tooling that enforces
the agent rules.

| Module | Document | What it does |
|---|---|---|
| Push checks | [push-checks.md](push-checks.md) | Through git's own pre-push hook, refuses a push that holds code which has not been documented and reviewed; tells a new agent session when that hook is not turned on or cannot run; and gives the push chain its list of branches ready to gather, its worktree, its landing step and its record of what was reviewed |
| Reply check | [reply-check.md](reply-check.md) | Reads each reply an agent is about to end on and sends it back for a rewrite when it breaks the rules for writing to the owner |
| Session digest | [session-digest.md](session-digest.md) | Turns the transcripts of other agent sessions into short text files a new session can read |

`tests/run-all.sh` runs the tests of all three modules, prints a `==` line naming each test file
before its output, and exits 1 if any of them fails.

Each document has the same sections: Purpose, Public interface, How it works, Uses, Used by,
Configuration and data.

The skills in `.claude/skills/`, the subagent definitions in `.claude/agents/` and `AGENTS.md`
are documentation themselves and have no module document. Where a skill calls a script, the
script's module lists the skill under **Used by**.
