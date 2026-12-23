#!/usr/bin/env python3
"""Stop hook: hold a reply to the rules for writing to the owner (AGENTS.md, rule 1).

Blocks a reply that
  - points back at an earlier message when it should restate the thing itself,
  - uses a term from this project's jargon list (.claude/hooks/jargon.txt),
  - lists decisions that are waiting on the owner without the context and the recommendation
    each one needs.

Exit code 2 sends the reasons back to the agent, which rewrites the reply. The hook does nothing
on the rewrite (stop_hook_active), so it cannot loop. It never blocks on its own failure: it
accepts the reply and says on standard error that the check was skipped, and why.
"""
import json
import os
import re
import sys

ACCEPT_THE_REPLY = 0
BLOCK_THE_REPLY = 2  # Claude Code: the agent is given standard error and must write again
JARGON_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "jargon.txt")

BACK_REFERENCE = re.compile(
    r"\b(in|from|see|per) my (last|earlier|previous|prior) (message|reply|note)\b"
    r"|\b(the|an) earlier (message|reply)\b"
    r"|\bas (above|before|discussed|mentioned)\b"
    r"|\bsee above\b"
    r"|\b(mentioned|quoted|listed|described|written out) (earlier|above|previously)\b"
    r"|\bfrom before\b",
    re.I)
# A heading for things waiting on the owner. A line about decisions counts only when it says
# they are the owner's to make: "Decisions made today:" heads a report, not a list of questions.
WAITING_HEADING = re.compile(
    r"^\W*(still )?waiting (on|for) you\b|^\W*(open )?(decisions?|questions?) for you\b"
    r"|^\W*decisions?\b(?!.*\b(made|taken|settled)\b).*\b((for|from|on) you|needed|pending)\b.*:\s*$"
    r"|^\W*still waiting (on|for) you\b",
    re.I)
LIST_ITEM = re.compile(r"^\s*(\d+[.)]|[-*]) ")
# A line indented this far belongs to the list item above it. A list marker indented less
# starts a new item; any other line indented less ends the list.
CONTINUATION_INDENTS = ("  ", "\t")
# Two full lines of 80 characters. What happens today, a real case, what each option does and
# a recommendation do not fit in less, so a shorter item is a label, not a question.
MIN_WAITING_ITEM_CHARS = 160
RECOMMENDATION_WORD = "recommend"
QUOTED_ITEM_CHARS = 80  # how much of a thin item's first line is quoted back to the agent


def main():
    try:
        return check_the_reply(json.load(sys.stdin))
    except Exception as error:  # whatever broke, a broken check must not hold a reply back
        sys.stderr.write(f"reply check skipped: {type(error).__name__}: {error}\n")
        return ACCEPT_THE_REPLY


def check_the_reply(hook_input):
    if hook_input.get("stop_hook_active"):
        return ACCEPT_THE_REPLY
    reply = last_reply(hook_input["transcript_path"])
    found = find_problems(reply, load_jargon(JARGON_PATH))
    if not found:
        return ACCEPT_THE_REPLY
    sys.stderr.write("Reply rules (AGENTS.md, rule 1). Rewrite this reply before ending: "
                     + "; ".join(found) + ".\n")
    return BLOCK_THE_REPLY


def last_reply(transcript_path):
    """The text the agent wrote since the owner last spoke."""
    with open(transcript_path) as transcript:
        rows = [json.loads(line) for line in transcript if line.strip()]
    texts = []
    for row in reversed(rows):
        message = row.get("message") or {}
        role = message.get("role") or row.get("type")
        content = message.get("content")
        if role == "user" and owner_spoke(content):
            break
        if role == "assistant":
            texts = text_blocks(content) + texts
    return "\n".join(texts)


def owner_spoke(content):
    """A tool result also arrives as a user message; only one with text is the owner."""
    return isinstance(content, str) or bool(text_blocks(content))


def text_blocks(content):
    if not isinstance(content, list):
        return []
    return [block.get("text", "") for block in content
            if isinstance(block, dict) and block.get("type") == "text"]


def load_jargon(path):
    """One term per line; '#' starts a comment. A term may be followed by ' = what to say'."""
    terms = []
    try:
        with open(path) as jargon_file:
            lines = jargon_file.readlines()
    except FileNotFoundError:
        return terms  # a project may have no list
    for line in lines:
        term, _, replacement = (part.strip() for part in line.split("#", 1)[0].partition("="))
        if term:
            terms.append((re.compile(r"\b" + re.escape(term) + r"\b", re.I), term, replacement))
    return terms


def find_problems(reply, jargon):
    prose = without_code(reply)
    found = []
    back_reference = BACK_REFERENCE.search(prose)
    if back_reference:
        found.append(f'it points back at earlier text ("{back_reference.group(0)}"): '
                     "restate the thing itself")
    for pattern, term, replacement in jargon:
        if pattern.search(prose):
            found.append(f'it uses the internal term "{term}": '
                         + (f"say {replacement}" if replacement else "say what it is in plain words"))
    for item in thin_waiting_items(reply):
        found.append(f'a waiting item lacks its context or a recommendation: "{item}" (each needs '
                     "what happens today, a real case, what each option does, and a recommendation)")
    return found


def without_code(text):
    text = re.sub(r"```.*?```", " ", text, flags=re.S)
    return re.sub(r"`[^`]*`", " ", text)


def thin_waiting_items(reply):
    """List items under a 'waiting on you' heading that lack context or a recommendation,
    each given as the start of its first line."""
    lines = reply.split("\n")
    thin = []
    for number, line in enumerate(lines):
        if WAITING_HEADING.search(line):
            thin += [item.split("\n")[0][:QUOTED_ITEM_CHARS]
                     for item in items_under(lines[number + 1:]) if is_thin(item)]
    return thin


def items_under(lines_after_heading):
    """The items of the list that follows a heading, each with its continuation lines."""
    items = []
    for line in lines_after_heading:
        if LIST_ITEM.match(line) and not is_indented(line):
            items.append(line)
        elif not items:
            if line.strip():
                break  # prose comes before any list, so the heading has no list
        elif is_continuation(line):
            items[-1] += "\n" + line
        else:
            break
    return [item.strip() for item in items]


def is_continuation(line):
    return not line.strip() or is_indented(line)


def is_indented(line):
    return line.startswith(CONTINUATION_INDENTS)


def is_thin(item):
    return len(item) < MIN_WAITING_ITEM_CHARS or RECOMMENDATION_WORD not in item.lower()


if __name__ == "__main__":
    sys.exit(main())
