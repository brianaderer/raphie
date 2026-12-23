# Reply check

[← Architecture index](README.md)

## Purpose

`AGENTS.md`, rule 1, sets out how an agent writes to the owner: a question is restated in full
every time, no internal term is used without being explained, and anything waiting on the owner
comes with its context and a recommendation. This module checks the parts of that rule a program
can check, on every reply, and sends a failing reply back to the agent to rewrite before the
owner sees the turn end.

The same rule forbids putting a decision in front of the owner as a multiple-choice prompt. That
part is enforced by configuration, not by this script: `.claude/settings.json` denies the
`AskUserQuestion` tool.

## Public interface

`.claude/hooks/reply_check.py`, run as `python3 .claude/hooks/reply_check.py`.

- **Input:** one JSON object on standard input, as Claude Code gives a hook that runs when an
  agent is about to stop. Two fields are read: `transcript_path`, the file holding the session's
  messages, and `stop_hook_active`, which is true when the agent is already rewriting after an
  earlier refusal.
- **Exit 0:** the reply is accepted. Nothing is printed, unless the check could not be made:
  then one line on standard error starts `reply check skipped:` and gives the reason.
- **Exit 2:** the reply is refused. One line on standard error lists every problem found.
  Claude Code gives that line to the agent, which rewrites the reply.

## How it works

`main` reads the input and hands it to `check_the_reply`, which does the three steps below.

1. **Find the reply** (`last_reply`). The script reads the transcript from the end backwards and
   collects the text the agent has written since the owner last wrote something, in the order it
   was written. Tool calls have no text (`text_blocks`). A tool result is stored as a message
   from the user, but only a message with text in it counts as the owner speaking
   (`owner_spoke`), so tool results are passed over and do not cut the reply short.
2. **Look for three problems** (`find_problems`).
   - *Pointing back.* Phrases that send the reader to an earlier message, such as "as mentioned"
     or "see above". The reply should say the thing again.
   - *Internal terms.* Any term listed in `.claude/hooks/jargon.txt` (`load_jargon`), matched as
     a whole word in any letter case. The message says what to write in its place if the list
     gives a replacement, and otherwise says to use plain words.
   - *Thin waiting items* (`thin_waiting_items`). A line that reads as a heading for things
     waiting on the owner, followed by a list. Such a heading is "Waiting on you" or "Still waiting
     on you" (or "for you"), "Decisions for you", "Questions for you", or a line that starts with
     "Decisions", ends in a colon and says the decisions are the owner's to make: it contains
     "for you", "from you", "on you", "needed" or "pending", and none of "made", "taken" or
     "settled". So a list of what was already decided is left alone, under "Decisions made today:"
     or "Decisions I made for you today:", and so is a list under "Still waiting on CI:", which
     waits on something other than the owner.

     `items_under` collects the list. A line that starts with a list marker and is indented by
     less than two spaces starts an item. A blank line, or a line indented by two spaces or a
     tab, belongs to the item above it (`is_continuation`). Any other line ends the list.

     An item is thin (`is_thin`) when it is shorter than 160 characters or does not contain the
     word "recommend". The 160 is two full lines of 80 characters: what happens today, a real
     case, each option and a recommendation do not fit in less. A thin item is reported by the
     first 80 characters of its first line.

   Text inside code spans and code blocks is left out of the first two checks, so quoting a
   command or a phrase does not trip them.
3. **Answer.** If anything was found, exit 2 with all of it in one message.

Two properties are deliberate:

- **It cannot loop.** When `stop_hook_active` is true the script accepts the reply without
  reading it, so a reply is sent back at most once.
- **Its own failure never blocks a reply, and is never silent.** If the input is not JSON, names
  no transcript, the transcript cannot be read, or anything else goes wrong, `main` writes one
  line to standard error, `reply check skipped:` and the error, and exits 0. A missing jargon
  file is not a failure: a project may have no list, and then no terms are checked. A jargon
  file that exists but cannot be read is a failure like any other.

The phrase lists are a coarse net: they catch the common wordings and nothing more. The rule
itself, in `AGENTS.md`, is the standard; passing this check does not prove a reply meets it.

**The tests.** `tests/hooks/test_reply_check.py`, run as `python3 tests/hooks/test_reply_check.py`,
uses only the standard library's `unittest`. It loads the script by its path, builds small
transcripts in a temporary folder, and covers each of the three problems, the reading of the
transcript, and what `main` returns and prints. `tests/run-all.sh` runs it with the other tests.

## Uses

- `python3`, standard library only.
- `.claude/hooks/jargon.txt`, read from the folder the script is in.
- The session transcript Claude Code names in the input. It is opened for reading only.

## Used by

- Claude Code, at the end of each agent turn, as set under `hooks.Stop` in
  `.claude/settings.json`. Nothing else calls it.

## Configuration and data

| What | Where | Meaning |
|---|---|---|
| Hook wiring | `.claude/settings.json`, under `hooks.Stop` | Runs the script when an agent is about to end its turn, with a limit of 20 seconds. |
| Denied tool | `.claude/settings.json`, under `permissions.deny` | `AskUserQuestion` is denied, so an agent cannot show the owner a multiple-choice prompt. |
| Term list | `.claude/hooks/jargon.txt` | One term per line. `term = what to say` gives the replacement. `#` starts a comment. The list ships empty; a term is added when the owner has to ask what it means. |
| Phrase lists, lengths and exit codes | Top of `.claude/hooks/reply_check.py` | `BACK_REFERENCE`, `WAITING_HEADING`, `LIST_ITEM`, `CONTINUATION_INDENTS`, `MIN_WAITING_ITEM_CHARS` (160), `RECOMMENDATION_WORD`, `QUOTED_ITEM_CHARS` (80), `ACCEPT_THE_REPLY` (0), `BLOCK_THE_REPLY` (2), `JARGON_PATH`. |
