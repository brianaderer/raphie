---
name: boot-up
description: Bring a fresh session up to speed by reviewing what the other agent sessions in this repository have been doing. Use when the owner says "boot up", "catch up" or "what are the other agents doing", and at the start of a session before taking a task. Ends by reporting ready.
---

# Boot up

The owner runs several agent sessions in this repository at once. A new session has read
`AGENTS.md`, but it does not know what the others did today: what is in flight, which decisions
landed in the last day, what the owner corrected. This skill reads that and reports ready.

The digest script reads Claude Code's session transcripts. Under another tool, point it at that
tool's transcripts or skip to step 3.

## Steps

1. **Digest the other sessions.** Transcripts are very large; never read one raw.

   ```bash
   python3 .claude/skills/boot-up/digest.py <scratch dir>/digests --self <this session's id> --days 3
   ```

   It writes one text file per session active in the last three days, holding the owner's
   messages and the agent's prose with no tool output, trimmed from the start so the latest work
   survives. It prints one line per session: id, size, last active, title. Widen `--days` if few
   come back.

2. **Read them in parallel.** Give read-only subagents about two digests each, all started in one
   message. Each brief says: read only, no deploys, no paid calls. For each session, report in
   under 450 words:
   - what it is working on (feature, plate, branch or worktree) and its state: done, in flight,
     blocked, or waiting on the owner;
   - the owner's decisions and corrections from the last two days, quoted with the date, flagging
     any that look newer than `AGENTS.md`;
   - mistakes the owner pushed back on, and what they wanted instead;
   - what another agent must not touch: files, branches, deploys, anything on hold.

3. **Check against the record** while they read: `git log --oneline -15`, `git worktree list`,
   and the Open table at the top of `plans/90-open-questions.md`. A session's claim that conflicts
   with a recorded decision loses to the decision.

4. **Absorb, do not reopen.** A standing instruction from the owner that is not yet in
   `AGENTS.md` is reported in step 5 so the owner can have it added. This skill does not edit
   `AGENTS.md` or any plate; another session may own them.

5. **Report ready.** Short, to the owner:
   - one line per session: what it is on and its state;
   - decisions and corrections picked up, quoted and dated;
   - collisions to avoid;
   - "Ready for a task."

   Do not start work or suggest tasks.
