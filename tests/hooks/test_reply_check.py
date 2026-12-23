"""Tests for .claude/hooks/reply_check.py, the check on each reply to the owner.

Run: python3 tests/hooks/test_reply_check.py
"""
import importlib.util
import io
import json
import os
import tempfile
import unittest
from unittest import mock

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REPLY_CHECK_PATH = os.path.join(REPO_ROOT, ".claude", "hooks", "reply_check.py")


def load_reply_check():
    """The script sits in a folder that is not a package, so it is loaded by its path."""
    spec = importlib.util.spec_from_file_location("reply_check", REPLY_CHECK_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


reply_check = load_reply_check()

NO_JARGON = []
RECOMMENDATION = "I recommend the first, because the owner already asked for it."
LONG_ENOUGH = "x" * reply_check.MIN_WAITING_ITEM_CHARS


class ScratchFolderTest(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.scratch_folder = scratch.name

    def write_file(self, name, text):
        path = os.path.join(self.scratch_folder, name)
        with open(path, "w") as file:
            file.write(text)
        return path

    def write_transcript(self, rows):
        return self.write_file("transcript.jsonl", "".join(json.dumps(row) + "\n" for row in rows))


def owner_says(text):
    return {"type": "user", "message": {"role": "user", "content": text}}


def agent_says(text):
    return {"type": "assistant",
            "message": {"role": "assistant", "content": [{"type": "text", "text": text}]}}


def agent_calls_a_tool():
    return {"type": "assistant",
            "message": {"role": "assistant", "content": [{"type": "tool_use", "name": "Bash"}]}}


def tool_answers(output):
    return {"type": "user",
            "message": {"role": "user", "content": [{"type": "tool_result", "content": output}]}}


class BackReferenceTest(unittest.TestCase):
    def test_a_back_reference_is_reported(self):
        found = reply_check.find_problems("As mentioned, the fix is in.", NO_JARGON)
        self.assertEqual(len(found), 1)
        self.assertIn('points back at earlier text ("As mentioned")', found[0])

    def test_a_back_reference_inside_a_code_span_is_not_reported(self):
        found = reply_check.find_problems("The check looks for `see above` in a reply.", NO_JARGON)
        self.assertEqual(found, [])

    def test_a_back_reference_inside_a_code_block_is_not_reported(self):
        found = reply_check.find_problems("The log said:\n```\nsee above\n```\nNothing else.", NO_JARGON)
        self.assertEqual(found, [])


class JargonTest(ScratchFolderTest):
    def test_a_jargon_term_is_reported_with_its_replacement(self):
        jargon = reply_check.load_jargon(self.write_file("jargon.txt", "flarp = the nightly import\n"))
        found = reply_check.find_problems("The Flarp failed twice.", jargon)
        self.assertEqual(found, ['it uses the internal term "flarp": say the nightly import'])

    def test_a_term_without_a_replacement_gets_the_plain_words_message(self):
        jargon = reply_check.load_jargon(self.write_file("jargon.txt", "flarp\n"))
        found = reply_check.find_problems("The flarp failed twice.", jargon)
        self.assertEqual(found, ['it uses the internal term "flarp": say what it is in plain words'])

    def test_a_term_is_matched_only_as_a_whole_word(self):
        jargon = reply_check.load_jargon(self.write_file("jargon.txt", "flarp\n"))
        self.assertEqual(reply_check.find_problems("The flarpers left.", jargon), [])

    def test_comments_and_blank_lines_in_the_list_are_not_terms(self):
        jargon = reply_check.load_jargon(self.write_file("jargon.txt", "# a comment\n\nflarp  # why\n"))
        self.assertEqual([term for _, term, _ in jargon], ["flarp"])

    def test_a_project_with_no_jargon_list_has_no_terms(self):
        missing = os.path.join(self.scratch_folder, "no-such-list.txt")
        self.assertEqual(reply_check.load_jargon(missing), [])

    def test_a_jargon_list_that_cannot_be_read_is_an_error_not_an_empty_list(self):
        a_folder_where_the_list_should_be = self.scratch_folder
        with self.assertRaises(OSError):
            reply_check.load_jargon(a_folder_where_the_list_should_be)


class WaitingItemTest(unittest.TestCase):
    def test_a_waiting_item_under_the_minimum_length_is_reported(self):
        reply = "Waiting on you:\n- Pick a database. I recommend Postgres."
        found = reply_check.find_problems(reply, NO_JARGON)
        self.assertEqual(len(found), 1)
        self.assertIn('"- Pick a database. I recommend Postgres."', found[0])

    def test_a_long_item_without_a_recommendation_is_reported(self):
        reply = f"Waiting on you:\n- {LONG_ENOUGH}"
        found = reply_check.find_problems(reply, NO_JARGON)
        self.assertEqual(len(found), 1)
        self.assertIn("lacks its context or a recommendation", found[0])

    def test_a_long_item_with_a_recommendation_passes(self):
        reply = f"Waiting on you:\n- {LONG_ENOUGH} {RECOMMENDATION}"
        self.assertEqual(reply_check.find_problems(reply, NO_JARGON), [])

    def test_a_reported_item_is_quoted_by_its_first_line_cut_short(self):
        reply = f"Waiting on you:\n- {LONG_ENOUGH}\n  and a second line"
        self.assertEqual(reply_check.thin_waiting_items(reply), ["- " + "x" * (reply_check.QUOTED_ITEM_CHARS - len("- "))])

    def test_each_item_of_a_list_is_judged_by_itself(self):
        reply = f"Waiting on you:\n1. {LONG_ENOUGH} {RECOMMENDATION}\n2. Also the logo."
        self.assertEqual(reply_check.thin_waiting_items(reply), ["2. Also the logo."])

    def test_an_indented_line_belongs_to_the_item_above_it(self):
        reply = f"Waiting on you:\n- {LONG_ENOUGH}\n  {RECOMMENDATION}"
        self.assertEqual(reply_check.thin_waiting_items(reply), [])

    def test_a_line_indented_by_one_space_does_not_continue_an_item(self):
        reply = f"Waiting on you:\n- {LONG_ENOUGH}\n {RECOMMENDATION}"
        self.assertEqual(len(reply_check.thin_waiting_items(reply)), 1)

    def test_the_list_ends_at_the_first_line_of_prose(self):
        reply = f"Waiting on you:\n- {LONG_ENOUGH} {RECOMMENDATION}\nDone today:\n- the logo"
        self.assertEqual(reply_check.thin_waiting_items(reply), [])

    def test_a_list_under_a_heading_about_decisions_already_made_is_not_waiting(self):
        reply = "Decisions made today:\n- Postgres.\n- No cache."
        self.assertEqual(reply_check.find_problems(reply, NO_JARGON), [])

    def test_decisions_the_agent_made_for_the_owner_are_not_waiting(self):
        reply = "Decisions I made for you today:\n- Postgres.\n- No cache."
        self.assertEqual(reply_check.find_problems(reply, NO_JARGON), [])

    def test_waiting_on_something_other_than_the_owner_is_not_waiting_on_the_owner(self):
        reply = "Still waiting on CI:\n- The lint job.\n- The build."
        self.assertEqual(reply_check.find_problems(reply, NO_JARGON), [])

    def test_a_list_under_still_waiting_on_you_is_waiting(self):
        reply = "Still waiting on you:\n- Postgres or SQLite?"
        self.assertEqual(reply_check.thin_waiting_items(reply), ["- Postgres or SQLite?"])

    def test_a_list_under_decisions_for_you_is_waiting(self):
        reply = "Decisions for you:\n- Postgres or SQLite?"
        self.assertEqual(reply_check.thin_waiting_items(reply), ["- Postgres or SQLite?"])

    def test_a_list_under_waiting_on_you_is_waiting(self):
        reply = "**Waiting on you:**\n- Postgres or SQLite?"
        self.assertEqual(reply_check.thin_waiting_items(reply), ["- Postgres or SQLite?"])

    def test_a_list_under_decisions_needed_from_you_is_waiting(self):
        reply = "Decisions I need from you:\n- Postgres or SQLite?"
        self.assertEqual(reply_check.thin_waiting_items(reply), ["- Postgres or SQLite?"])


class LastReplyTest(ScratchFolderTest):
    def test_the_reply_stops_at_the_owners_last_text_message(self):
        transcript = self.write_transcript([
            agent_says("before the owner spoke"),
            owner_says("carry on"),
            agent_says("after the owner spoke"),
        ])
        self.assertEqual(reply_check.last_reply(transcript), "after the owner spoke")

    def test_an_owner_message_made_of_text_blocks_also_ends_the_reply(self):
        transcript = self.write_transcript([
            agent_says("before the owner spoke"),
            {"type": "user", "message": {"role": "user", "content": [{"type": "text", "text": "go"}]}},
            agent_says("after the owner spoke"),
        ])
        self.assertEqual(reply_check.last_reply(transcript), "after the owner spoke")

    def test_tool_result_rows_are_skipped_not_taken_for_the_owner(self):
        transcript = self.write_transcript([
            owner_says("carry on"),
            agent_says("first part"),
            agent_calls_a_tool(),
            tool_answers("tool output"),
            agent_says("second part"),
        ])
        self.assertEqual(reply_check.last_reply(transcript), "first part\nsecond part")


    def test_the_text_blocks_of_one_message_keep_their_order(self):
        two_blocks = {"type": "assistant", "message": {"role": "assistant", "content": [
            {"type": "text", "text": "first block"}, {"type": "text", "text": "second block"}]}}
        transcript = self.write_transcript([owner_says("carry on"), two_blocks])
        self.assertEqual(reply_check.last_reply(transcript), "first block\nsecond block")


class MainTest(ScratchFolderTest):
    def run_main(self, hook_input):
        """Returns (exit code, what was written to standard error)."""
        errors = io.StringIO()
        with mock.patch("sys.stdin", io.StringIO(hook_input)), mock.patch("sys.stderr", errors):
            return reply_check.main(), errors.getvalue()

    def transcript_ending_in(self, reply):
        return self.write_transcript([owner_says("carry on"), agent_says(reply)])

    def test_main_blocks_a_reply_with_a_problem_and_says_why(self):
        transcript = self.transcript_ending_in("As mentioned, it is done.")
        exit_code, errors = self.run_main(json.dumps({"transcript_path": transcript}))
        self.assertEqual(exit_code, 2)
        self.assertIn("points back at earlier text", errors)

    def test_main_accepts_a_reply_with_no_problem_and_says_nothing(self):
        transcript = self.transcript_ending_in("It is done.")
        self.assertEqual(self.run_main(json.dumps({"transcript_path": transcript})), (0, ""))

    def test_main_returns_0_when_stop_hook_active_is_set(self):
        transcript = self.transcript_ending_in("As mentioned, it is done.")
        hook_input = json.dumps({"transcript_path": transcript, "stop_hook_active": True})
        self.assertEqual(self.run_main(hook_input), (0, ""))

    def test_main_does_not_block_when_the_transcript_cannot_be_read_but_says_it_skipped(self):
        missing = os.path.join(self.scratch_folder, "no-such-transcript.jsonl")
        exit_code, errors = self.run_main(json.dumps({"transcript_path": missing}))
        self.assertEqual(exit_code, 0)
        self.assertRegex(errors, r"^reply check skipped: .*no-such-transcript\.jsonl.*\n$")

    def test_main_does_not_block_when_its_input_is_not_json_but_says_it_skipped(self):
        exit_code, errors = self.run_main("not json")
        self.assertEqual(exit_code, 0)
        self.assertRegex(errors, r"^reply check skipped: .+\n$")

    def test_main_does_not_block_when_no_transcript_is_named_but_says_it_skipped(self):
        exit_code, errors = self.run_main("{}")
        self.assertEqual(exit_code, 0)
        self.assertRegex(errors, r"^reply check skipped: .+\n$")


if __name__ == "__main__":
    unittest.main()
