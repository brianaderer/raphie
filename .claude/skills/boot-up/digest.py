#!/usr/bin/env python3
"""Digest the other Claude Code sessions of this repository into readable text.

Usage: digest.py OUT_DIR [--self SESSION_ID] [--days N] [--max-chars N] [--project DIR]

Writes OUT_DIR/<session>.txt for each session active in the last N days (default 3): the owner's
messages and the agent's prose, without tool output, oldest first. A long session is trimmed from
the start, so the most recent work is kept. Prints one line per session.

Read-only: transcripts are opened for reading and never changed.
"""
import argparse
import collections
import glob
import json
import os
import re
import time

DEFAULT_DAYS = 3
DEFAULT_MAX_CHARS = 120_000
SECONDS_PER_DAY = 86400
TRANSCRIPTS_HOME = "~/.claude/projects"
TRANSCRIPT_SUFFIX = ".jsonl"
TITLE_ROW = "ai-title"
OWNER_ROW, AGENT_ROW = "user", "assistant"
SPEAKER_OF = {OWNER_ROW: "OWNER", AGENT_ROW: "AGENT"}
TIMESTAMP_TO_THE_MINUTE = len("2026-12-23T09:30")
SYSTEM_REMINDER_OPENING = "<system-reminder>"
LOCAL_COMMAND_OPENINGS = ("<local-command", "<command-")
CONTINUED_SESSION_OPENING = "This session is being continued"
SUMMARY_MARKER = "[SUMMARY OF EARLIER CONTEXT]\n"
TRIMMED_MARKER = "[...earlier trimmed...]\n"

SessionDigest = collections.namedtuple("SessionDigest", "session_id title last_active body")


def main():
    arguments = parse_arguments()
    source = transcript_dir(arguments.project)
    if not os.path.isdir(source):
        raise SystemExit(f"no transcripts found at {source}")
    os.makedirs(arguments.out, exist_ok=True)
    cutoff = time.time() - arguments.days * SECONDS_PER_DAY
    for path in recent_transcripts(source, cutoff, arguments.own_session_id):
        session = session_digest(path, arguments.max_chars)
        write_digest(session, arguments.out)
        print(f"{session.session_id}\t{len(session.body)}\t{session.last_active}\t{session.title}")


def parse_arguments():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("out")
    parser.add_argument("--self", dest="own_session_id", default="",
                        help="this session's id, to leave out")
    parser.add_argument("--days", type=float, default=DEFAULT_DAYS)
    parser.add_argument("--max-chars", type=int, default=DEFAULT_MAX_CHARS)
    parser.add_argument("--project", default=os.getcwd(), help="repository root (default: here)")
    return parser.parse_args()


def transcript_dir(repo):
    """Claude Code keeps a project's transcripts under a folder named for its path."""
    name = re.sub(r"[^A-Za-z0-9]", "-", os.path.abspath(repo))
    return os.path.expanduser(os.path.join(TRANSCRIPTS_HOME, name))


def recent_transcripts(source, cutoff, own_session_id):
    """Transcripts in `source` changed since `cutoff`, most recent first, without this session's."""
    paths = sorted(glob.glob(os.path.join(source, "*" + TRANSCRIPT_SUFFIX)),
                   key=os.path.getmtime, reverse=True)
    return [path for path in paths
            if session_id_of(path) != own_session_id and os.path.getmtime(path) >= cutoff]


def session_id_of(path):
    return os.path.basename(path)[:-len(TRANSCRIPT_SUFFIX)]


def session_digest(path, max_chars):
    title, body = digest(path)
    last_active = time.ctime(os.path.getmtime(path))
    return SessionDigest(session_id_of(path), title, last_active, trimmed_to(body, max_chars))


def digest(path):
    """The session's title and its conversation: (title, body)."""
    title, messages = "", []
    with open(path, errors="replace") as transcript:
        for line in transcript:
            try:
                row = json.loads(line)
            except ValueError:
                continue  # a session still being written can end in a half line
            if row.get("type") == TITLE_ROW:
                title = row.get("aiTitle", title)
            if is_conversation(row):
                messages.append(rendered(row))
    return title, "".join(messages)


def is_conversation(row):
    """True for what the owner typed and the prose the agent wrote back, nothing else."""
    text = text_of(row)
    return (is_message_of_the_main_thread(row) and bool(text)
            and not is_system_reminder(text) and not is_local_command_record(row, text))


def is_message_of_the_main_thread(row):
    """A side-chain row belongs to a subagent's conversation, not this session's."""
    return row.get("type") in SPEAKER_OF and not row.get("isSidechain")


def is_system_reminder(text):
    return text.startswith(SYSTEM_REMINDER_OPENING)


def is_local_command_record(row, text):
    """Claude Code stores a slash command and its output as if the owner had typed them."""
    return row.get("type") == OWNER_ROW and text.startswith(LOCAL_COMMAND_OPENINGS)


def text_of(row):
    """The row's text. A tool call or tool output has none, which is how they drop out."""
    content = (row.get("message") or {}).get("content")
    if isinstance(content, str):
        return content.strip()
    blocks = [block.get("text", "") for block in content or []
              if isinstance(block, dict) and block.get("type") == "text"]
    return "\n".join(blocks).strip()


def rendered(row):
    text = text_of(row)
    if row.get("type") == OWNER_ROW and text.startswith(CONTINUED_SESSION_OPENING):
        text = SUMMARY_MARKER + text
    minute = (row.get("timestamp") or "")[:TIMESTAMP_TO_THE_MINUTE]
    return f"--- {SPEAKER_OF[row['type']]} {minute}\n{text}\n"


def trimmed_to(body, max_chars):
    """The end of the body is kept, because the most recent work is what a new session needs."""
    if len(body) <= max_chars:
        return body
    return TRIMMED_MARKER + body[-max_chars:]


def write_digest(session, out_dir):
    with open(os.path.join(out_dir, session.session_id + ".txt"), "w") as digest_file:
        digest_file.write(f"SESSION {session.session_id}\nTITLE {session.title}\n"
                          f"LAST {session.last_active}\n\n{session.body}")


if __name__ == "__main__":
    main()
