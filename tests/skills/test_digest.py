"""Tests for .claude/skills/boot-up/digest.py, which cuts session transcripts down to prose.

Run: python3 tests/skills/test_digest.py
"""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIGEST_PATH = os.path.join(REPO_ROOT, ".claude", "skills", "boot-up", "digest.py")


def load_digest():
    """The folder's name has a hyphen, so the script cannot be imported by name."""
    spec = importlib.util.spec_from_file_location("digest", DIGEST_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


digest = load_digest()


def owner_says(text, timestamp="2026-12-23T09:30:15.123Z"):
    return {"type": "user", "timestamp": timestamp, "message": {"role": "user", "content": text}}


def agent_says(text, timestamp="2026-12-23T09:31:40.456Z"):
    return {"type": "assistant", "timestamp": timestamp,
            "message": {"role": "assistant", "content": [{"type": "text", "text": text}]}}


class ScratchFolderTest(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.scratch_folder = scratch.name

    def write_transcript(self, lines, session_id="session"):
        """Each line is a row to store as JSON, or a string to store exactly as it is."""
        path = os.path.join(self.scratch_folder, session_id + ".jsonl")
        with open(path, "w") as transcript:
            for line in lines:
                transcript.write((line if isinstance(line, str) else json.dumps(line)) + "\n")
        return path

    def body_of(self, lines):
        _title, body = digest.digest(self.write_transcript(lines))
        return body


class DigestTest(ScratchFolderTest):
    def test_owner_and_agent_text_are_kept_in_order(self):
        body = self.body_of([owner_says("build it"), agent_says("built"), owner_says("thanks")])
        self.assertEqual(body, "--- OWNER 2026-12-23T09:30\nbuild it\n"
                               "--- AGENT 2026-12-23T09:31\nbuilt\n"
                               "--- OWNER 2026-12-23T09:30\nthanks\n")

    def test_tool_output_is_left_out(self):
        tool_call = {"type": "assistant", "message": {"content": [{"type": "tool_use", "name": "Bash"}]}}
        tool_output = {"type": "user", "message": {"content": [{"type": "tool_result", "content": "noise"}]}}
        body = self.body_of([owner_says("build it"), tool_call, tool_output])
        self.assertEqual(body, "--- OWNER 2026-12-23T09:30\nbuild it\n")

    def test_side_chain_rows_are_left_out(self):
        from_a_subagent = dict(agent_says("subagent prose"), isSidechain=True)
        self.assertEqual(self.body_of([from_a_subagent]), "")

    def test_system_reminder_rows_are_left_out(self):
        self.assertEqual(self.body_of([owner_says("<system-reminder>be good</system-reminder>")]), "")

    def test_local_command_rows_are_left_out(self):
        body = self.body_of([owner_says("<local-command-stdout>ok</local-command-stdout>"),
                             owner_says("<command-name>/clear</command-name>")])
        self.assertEqual(body, "")

    def test_a_malformed_line_is_skipped(self):
        half_written_line = '{"type": "user", "message": {"content": "cut off he'
        body = self.body_of([owner_says("build it"), half_written_line])
        self.assertEqual(body, "--- OWNER 2026-12-23T09:30\nbuild it\n")

    def test_the_title_row_is_picked_up(self):
        path = self.write_transcript([{"type": "ai-title", "aiTitle": "Fix the push checks"},
                                      owner_says("build it")])
        title, _body = digest.digest(path)
        self.assertEqual(title, "Fix the push checks")

    def test_a_session_with_no_title_row_has_an_empty_title(self):
        title, _body = digest.digest(self.write_transcript([owner_says("build it")]))
        self.assertEqual(title, "")

    def test_a_summary_of_a_continued_session_is_kept_and_labelled(self):
        body = self.body_of([owner_says("This session is being continued from an earlier one.")])
        self.assertEqual(body, "--- OWNER 2026-12-23T09:30\n[SUMMARY OF EARLIER CONTEXT]\n"
                               "This session is being continued from an earlier one.\n")


class TrimmedToTest(unittest.TestCase):
    def test_a_body_over_the_limit_keeps_its_end_and_gains_the_trimmed_marker(self):
        self.assertEqual(digest.trimmed_to("early work, late work", len("late work")),
                         "[...earlier trimmed...]\nlate work")

    def test_a_body_at_the_limit_is_left_alone(self):
        self.assertEqual(digest.trimmed_to("late work", len("late work")), "late work")


class TranscriptDirTest(unittest.TestCase):
    def test_transcript_dir_turns_a_path_into_the_folder_name(self):
        self.assertEqual(digest.transcript_dir("/Users/someone/my_project.v2"),
                         os.path.expanduser("~/.claude/projects/-Users-someone-my-project-v2"))


class RecentTranscriptsTest(ScratchFolderTest):
    def write_transcript_last_changed(self, session_id, seconds_ago):
        path = self.write_transcript([owner_says("hello")], session_id)
        changed = time.time() - seconds_ago
        os.utime(path, (changed, changed))
        return path

    def test_recent_transcripts_come_most_recently_changed_first(self):
        older = self.write_transcript_last_changed("older", seconds_ago=200)
        newer = self.write_transcript_last_changed("newer", seconds_ago=100)
        cutoff = time.time() - 1000
        self.assertEqual(digest.recent_transcripts(self.scratch_folder, cutoff, ""), [newer, older])

    def test_a_transcript_last_changed_before_the_cutoff_is_left_out(self):
        self.write_transcript_last_changed("stale", seconds_ago=2000)
        cutoff = time.time() - 1000
        self.assertEqual(digest.recent_transcripts(self.scratch_folder, cutoff, ""), [])

    def test_the_sessions_own_transcript_is_left_out(self):
        self.write_transcript_last_changed("myself", seconds_ago=100)
        other = self.write_transcript_last_changed("other", seconds_ago=100)
        cutoff = time.time() - 1000
        self.assertEqual(digest.recent_transcripts(self.scratch_folder, cutoff, "myself"), [other])


class WriteDigestTest(ScratchFolderTest):
    def test_write_digest_puts_the_session_title_and_time_above_the_body(self):
        session = digest.SessionDigest("abc", "Fix the push checks", "Wed Dec 23 09:31:00 2026",
                                       "--- OWNER 2026-12-23T09:30\nbuild it\n")
        digest.write_digest(session, self.scratch_folder)
        with open(os.path.join(self.scratch_folder, "abc.txt")) as written:
            self.assertEqual(written.read(),
                             "SESSION abc\nTITLE Fix the push checks\nLAST Wed Dec 23 09:31:00 2026\n\n"
                             "--- OWNER 2026-12-23T09:30\nbuild it\n")


class CommandLineTest(ScratchFolderTest):
    """Runs the script as the boot-up skill does, with a scratch folder as the home folder."""

    def run_digest(self, *arguments):
        environment = dict(os.environ, HOME=self.scratch_folder)
        return subprocess.run([sys.executable, DIGEST_PATH, *arguments],
                              capture_output=True, text=True, env=environment)

    def test_one_file_and_one_line_are_written_per_session(self):
        project = os.path.join(self.scratch_folder, "project")
        transcripts = os.path.join(self.scratch_folder, ".claude", "projects",
                                   os.path.basename(digest.transcript_dir(project)))
        os.makedirs(transcripts)
        with open(os.path.join(transcripts, "abc.jsonl"), "w") as transcript:
            transcript.write(json.dumps(owner_says("build it")) + "\n")
        out = os.path.join(self.scratch_folder, "out")
        result = self.run_digest(out, "--project", project)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertRegex(result.stdout, r"^abc\t36\t.+\t\n$")
        self.assertEqual(os.listdir(out), ["abc.txt"])

    def test_a_project_with_no_transcripts_stops_with_a_message(self):
        project = os.path.join(self.scratch_folder, "never-opened")
        result = self.run_digest(os.path.join(self.scratch_folder, "out"), "--project", project)
        self.assertEqual(result.returncode, 1)
        self.assertIn("no transcripts found at", result.stderr)


if __name__ == "__main__":
    unittest.main()
