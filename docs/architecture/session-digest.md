# Session digest

[← Architecture index](README.md)

## Purpose

The owner runs several agent sessions in this repository at once. A session that is just starting
needs to know what the others have been doing, but their transcripts are far too large to read:
most of each is tool output. This module cuts each recent transcript down to the conversation
itself, so the `boot-up` skill can hand the result to readers.

## Public interface

`.claude/skills/boot-up/digest.py`:

```bash
python3 .claude/skills/boot-up/digest.py OUT_DIR [--self SESSION_ID] [--days N] [--max-chars N] [--project DIR]
```

| Argument | Default | Meaning |
|---|---|---|
| `OUT_DIR` | required | Folder to write the digests into. Created if missing. |
| `--self` | none | The id of the session running the script, so it leaves itself out. |
| `--days` | `3` | Only sessions whose transcript changed within this many days. |
| `--max-chars` | `120000` | The most text kept per session. |
| `--project` | the current folder | The repository whose sessions are wanted. |

It writes `OUT_DIR/<session id>.txt` for each session, and prints one line per session, most
recently active first: session id, size of the digest in characters, time last active, and title,
separated by tabs.

If the project has no transcript folder it stops with `no transcripts found at <folder>` and
exit 1.

## How it works

Claude Code keeps each project's transcripts in a folder under `~/.claude/projects/` named after
the project's full path, with every character that is not a letter or digit replaced by `-`.
Each session is one `.jsonl` file there, one JSON record per line.

`main` reads the arguments (`parse_arguments`) and finds the folder (`transcript_dir`).
`recent_transcripts` lists the files changed since the cutoff, most recent first, without the
session's own. For each, `session_digest` builds the digest and `write_digest` stores it.

`digest` reads one transcript and keeps the records that are a message from the owner or prose
from the agent (`is_conversation`). It drops:

- tool calls and tool output, which hold no text (`text_of`);
- records from subagents, which Claude Code marks as a side chain
  (`is_message_of_the_main_thread`);
- system reminders (`is_system_reminder`) and the records Claude Code writes for its own slash
  commands (`is_local_command_record`);
- lines that are not valid JSON. A session that is still being written can end in half a line,
  so such a line is skipped, not treated as an error.

Each kept message is written under a line saying who wrote it, `OWNER` or `AGENT`, and when. A
summary Claude Code inserted when a long session was continued is kept and labelled as a summary.
The session's title is taken from the transcript when it has one.

If the result is longer than the limit, `trimmed_to` cuts the start and keeps the end, because
the most recent work is what a new session needs. The text then begins with
`[...earlier trimmed...]`.

The transcripts are opened for reading only and never changed.

**The tests.** `tests/skills/test_digest.py`, run as `python3 tests/skills/test_digest.py`, uses
only the standard library's `unittest`. The script sits in a folder with a hyphen in its name, so
the tests load it by its path. They build small transcripts in a temporary folder, and run the
script once from the command line with that folder standing in for the home folder, so no real
transcript is read. `tests/run-all.sh` runs them with the other tests.

## Uses

- `python3`, standard library only.
- Claude Code's transcript files under `~/.claude/projects/`. Their location and record format
  belong to Claude Code, not to this repository, and may change with it. Under another agent tool
  the script finds nothing.

## Used by

- The `boot-up` skill (`.claude/skills/boot-up/SKILL.md`), as its first step. Nothing else calls
  it, and no hook runs it. The `push-chain` skill reaches it through `boot-up`, to learn whether
  another session is still working on a branch before gathering it.

## Configuration and data

Nothing is configured outside the arguments above. Their defaults, the marker texts and the
other fixed values are named at the top of the script (`DEFAULT_DAYS`, `DEFAULT_MAX_CHARS`,
`TRIMMED_MARKER`, `SUMMARY_MARKER` and the rest). The script reads from `~/.claude/projects/`
and writes only into `OUT_DIR`. The `boot-up` skill tells the agent to use a scratch folder for it.
