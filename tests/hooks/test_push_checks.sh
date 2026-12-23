#!/usr/bin/env bash
# Offline tests for the scripts that hold a push back until its commits have been
# through /push-chain: the checks in .claude/hooks/ that decide which commits need
# the chain, the chain's worktree and landing step, the hook git runs before a
# push (.githooks/pre-push), the notice an agent session gets when that hook is not
# turned on (.claude/hooks/push-gate-status.sh), and the list of branches the chain
# may gather (.claude/hooks/mark-ready.sh and .claude/hooks/finished-branches.sh).
# Every test builds its own throwaway git repositories, so one failure cannot
# cause another. Every function named test_* is run.
# Run: tests/hooks/test_push_checks.sh
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "$0")/../.." && pwd)
HOOKS="$REPO_ROOT/.claude/hooks"
TEST_TMP="$REPO_ROOT/.test-tmp"
mkdir -p "$TEST_TMP"
SCRATCH_ROOT=$(mktemp -d "$TEST_TMP/run.XXXXXX")
# A folder that is inside no git repository. $SCRATCH_ROOT is inside this one.
OUTSIDE_ANY_REPO=$(mktemp -d)
failures=0

remove_scratch_folders() {
  rm -rf "$SCRATCH_ROOT" "$OUTSIDE_ANY_REPO"
  # Another run may still be using .test-tmp/, so it goes only when it is empty.
  rmdir "$TEST_TMP" 2>/dev/null || true
}
trap remove_scratch_folders EXIT

# ---- building repositories -------------------------------------------------

new_repo() {
  local dir
  dir=$(mktemp -d "$SCRATCH_ROOT/repo.XXXXXX")
  git -C "$dir" init -q
  git -C "$dir" config user.email test@example.com
  git -C "$dir" config user.name test
  echo "$dir"
}

commit_files() {
  local dir=$1 message=$2; shift 2
  local path
  for path in "$@"; do
    mkdir -p "$dir/$(dirname "$path")"
    echo "$RANDOM" >> "$dir/$path"
  done
  git -C "$dir" add -- "$@"
  git -C "$dir" commit -q -m "$message"
}

# A repo with a bare "remote" holding its first commit, so later commits are unpushed,
# and with the terminal hook turned on.
new_repo_with_remote() {
  local repo remote
  repo=$(new_repo); commit_files "$repo" "base" src/base.py
  remote=$(mktemp -d "$SCRATCH_ROOT/remote.XXXXXX")
  git -C "$remote" init -q --bare
  git -C "$repo" remote add origin "$remote"
  SKIP_PUSH_CHAIN=1 git -C "$repo" push -q -u origin HEAD 2>/dev/null
  mkdir -p "$repo/.claude" && cp -R "$HOOKS" "$repo/.claude/hooks"
  mkdir -p "$repo/.githooks" && cp "$REPO_ROOT/.githooks/pre-push" "$repo/.githooks/pre-push"
  git -C "$repo" config core.hooksPath .githooks
  echo "$repo"
}

repo_with_unreviewed_code() {
  local repo
  repo=$(new_repo_with_remote); commit_files "$repo" "code" src/a.py
  echo "$repo"
}

short_sha() { git -C "$1" rev-parse --short "$2"; }

in_repo() { (cd "$1" && shift && "$@"); }

# ---- assertions ------------------------------------------------------------

pass() { echo "ok   - $1"; }

fail() {
  echo "FAIL - $1"
  failures=$((failures + 1))
}

expect_exit() {
  local expected=$1 description=$2; shift 2
  "$@" >/dev/null 2>&1
  local actual=$?
  if [ "$actual" -eq "$expected" ]; then
    pass "$description"
  else
    fail "$description (expected exit $expected, got $actual)"
  fi
}

expect_output() {
  local expected=$1 description=$2; shift 2
  local printed actual status
  printed=$("$@" 2>/dev/null); status=$?
  actual=$(tr '\n' ' ' <<<"$printed" | sed 's/ $//')
  if [ "$status" -eq 0 ] && [ "$actual" = "$expected" ]; then
    pass "$description"
  else
    fail "$description (expected '$expected' and exit 0, got '$actual' and exit $status)"
  fi
}

expect_stdout_holding() {
  local wanted=$1 description=$2 actual
  shift 2
  actual=$("$@" 2>/dev/null) || true
  if [[ "$actual" == *"$wanted"* ]]; then pass "$description"
  else fail "$description (expected output holding '$wanted', got '$actual')"; fi
}

expect_error_message() {
  local expected=$1 description=$2; shift 2
  local errors
  errors=$("$@" 2>&1 >/dev/null)
  if grep -qF -- "$expected" <<<"$errors"; then
    pass "$description"
  else
    fail "$description (expected standard error to contain '$expected', got '$errors')"
  fi
}

# ---- has-source-changes.sh -------------------------------------------------

test_has_source_changes() {
  local repo
  repo=$(new_repo); commit_files "$repo" "first" setup.sh
  expect_exit 0 "first commit with a .sh file has source changes" in_repo "$repo" "$HOOKS/has-source-changes.sh" HEAD
  commit_files "$repo" "readme" README.md
  expect_exit 1 "README-only commit has no source changes" in_repo "$repo" "$HOOKS/has-source-changes.sh" HEAD
  commit_files "$repo" "json" config/foo.json
  expect_exit 1 "JSON-only commit has no source changes" in_repo "$repo" "$HOOKS/has-source-changes.sh" HEAD
  commit_files "$repo" "python" src/a.py
  expect_exit 0 "commit adding a .py file has source changes" in_repo "$repo" "$HOOKS/has-source-changes.sh" HEAD
  commit_files "$repo" "hook" .githooks/pre-push
  expect_exit 0 "commit touching an extensionless git hook has source changes" in_repo "$repo" "$HOOKS/has-source-changes.sh" HEAD
  expect_exit 2 "an unknown commit is an error, not a 'no'" in_repo "$repo" "$HOOKS/has-source-changes.sh" deadbeef
}

test_has_source_changes_reads_a_file_list_longer_than_a_pipe_holds() {
  # About 40 KB of paths: more than a pipe holds at once. A check that stops reading
  # at its first match while the list is still being written would end on a broken
  # pipe and answer wrongly.
  local repo paths_beyond_one_pipe_buffer=2000 paths=() number
  repo=$(new_repo)
  for number in $(seq 1 "$paths_beyond_one_pipe_buffer"); do paths+=("src/bulk/f$number.py"); done
  commit_files "$repo" "bulk" "${paths[@]}"
  expect_exit 0 "a commit of $paths_beyond_one_pipe_buffer .py files, a list longer than a pipe holds, still has source changes" in_repo "$repo" "$HOOKS/has-source-changes.sh" HEAD
}

# ---- is-skippable-commit.sh ------------------------------------------------

test_is_skippable_commit() {
  local repo
  repo=$(new_repo); commit_files "$repo" "code" src/a.py
  expect_exit 1 "a code commit is not skippable" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" HEAD
  commit_files "$repo" "docs" docs/a.md README.md
  expect_exit 0 "a docs-and-README-only commit is skippable" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" HEAD
  commit_files "$repo" "plan" plans/10-feature.md AGENTS.md .claude/skills/x/SKILL.md
  expect_exit 0 "a commit of plates and other markdown is skippable" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" HEAD
  commit_files "$repo" "docs and config" docs/a.md settings.json
  expect_exit 1 "a commit that also changes a non-documentation file is not skippable" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" HEAD
  echo change >> "$repo/src/a.py"; git -C "$repo" add -A
  git -C "$repo" commit -q -m "docs: sync" -m "Docs-Sync: abc"
  expect_exit 0 "a commit with the Docs-Sync trailer is skippable even if it touches code" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" HEAD
}

test_is_skippable_commit_reports_an_unknown_commit_as_an_error() {
  local repo
  repo=$(new_repo); commit_files "$repo" "code" src/a.py
  expect_exit 2 "an unknown commit is an error, not a 'skip'" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" deadbeef
  expect_error_message "no such commit: deadbeef" "the error names the unknown commit" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" deadbeef
}

# ---- changed-files.sh ------------------------------------------------------

test_changed_files_of_a_merge_are_what_the_merged_branch_brought_in() {
  local repo
  repo=$(new_repo); commit_files "$repo" "base" README.md
  git -C "$repo" checkout -q -b feature
  commit_files "$repo" "feature" src/feature.py
  git -C "$repo" checkout -q -
  commit_files "$repo" "main moves on" docs/main.md
  git -C "$repo" merge -q --no-ff feature -m "merge feature"
  expect_output "src/feature.py" "a merge lists only what the merged branch brought in" in_repo "$repo" "$HOOKS/changed-files.sh" HEAD
}

test_changed_files_of_a_root_commit_are_every_file_in_it() {
  local repo
  repo=$(new_repo); commit_files "$repo" "root" README.md src/a.py
  expect_output "README.md src/a.py" "a root commit, which has no parent, lists every file in it" in_repo "$repo" "$HOOKS/changed-files.sh" HEAD
}

test_changed_files_of_an_ordinary_commit_are_only_its_own() {
  local repo
  repo=$(new_repo); commit_files "$repo" "root" README.md
  commit_files "$repo" "second" src/a.py
  expect_output "src/a.py" "a commit with one parent lists only what it changed" in_repo "$repo" "$HOOKS/changed-files.sh" HEAD
}

# ---- chain-worktree.sh -----------------------------------------------------

# Make a documentation commit for <base> in a fresh chain worktree. Echoes
# "<worktree> <docs sha>". <doc file> is edited if it exists, created if not.
make_docs_commit_on() {
  local repo=$1 base=$2 doc_file=$3 worktree
  worktree=$(in_repo "$repo" "$HOOKS/chain-worktree.sh" create "$base")
  mkdir -p "$worktree/$(dirname "$doc_file")"
  echo "documented" >> "$worktree/$doc_file"
  git -C "$worktree" add -- "$doc_file"
  git -C "$worktree" commit -q -m "docs: sync" -m "Docs-Sync: $base"
  echo "$worktree $(git -C "$worktree" rev-parse HEAD)"
}

test_chain_worktree_lands_docs_without_touching_other_work() {
  local repo base worktree docs
  repo=$(new_repo); commit_files "$repo" "code" src/a.py docs/a.md
  base=$(git -C "$repo" rev-parse HEAD)
  read -r worktree docs <<<"$(make_docs_commit_on "$repo" "$base" docs/a.md)"
  commit_files "$repo" "other work" src/b.py
  echo "staged" >> "$repo/src/a.py"; git -C "$repo" add src/a.py
  expect_exit 0 "landing the docs commit succeeds with other work staged" in_repo "$repo" "$HOOKS/chain-worktree.sh" land "$base" "$docs"
  expect_output "docs/a.md" "the landed commit contains only the docs" git -C "$repo" show --name-only --format= HEAD
  expect_exit 0 "the landed commit keeps the Docs-Sync trailer" in_repo "$repo" "$HOOKS/is-skippable-commit.sh" HEAD
  expect_output "M  src/a.py" "the other staged work is still staged" git -C "$repo" status --porcelain -- src
  in_repo "$repo" "$HOOKS/chain-worktree.sh" remove "$worktree"
}

test_chain_worktree_lands_a_docs_commit_that_adds_a_file() {
  local repo base worktree docs
  repo=$(new_repo); commit_files "$repo" "code" src/a.py
  base=$(git -C "$repo" rev-parse HEAD)
  read -r worktree docs <<<"$(make_docs_commit_on "$repo" "$base" docs/new-module.md)"
  expect_exit 0 "landing a docs commit that creates a file succeeds" in_repo "$repo" "$HOOKS/chain-worktree.sh" land "$base" "$docs"
  expect_output "docs/new-module.md" "the landed commit contains the new file" git -C "$repo" show --name-only --format= HEAD
  expect_output "" "nothing is left behind untracked" git -C "$repo" status --porcelain -- docs
  in_repo "$repo" "$HOOKS/chain-worktree.sh" remove "$worktree"
}

test_chain_worktree_parks_docs_when_their_files_have_local_edits() {
  local repo base worktree docs
  repo=$(new_repo); commit_files "$repo" "code" src/a.py docs/a.md
  base=$(git -C "$repo" rev-parse HEAD)
  read -r worktree docs <<<"$(make_docs_commit_on "$repo" "$base" docs/a.md)"
  echo "someone else is editing" >> "$repo/docs/a.md"
  expect_exit 3 "landing is refused when the docs' files have local edits" in_repo "$repo" "$HOOKS/chain-worktree.sh" land "$base" "$docs"
  expect_exit 0 "the docs commit is parked on a branch" git -C "$repo" rev-parse --verify "docs-sync/$(git -C "$repo" rev-parse --short "$base")"
  in_repo "$repo" "$HOOKS/chain-worktree.sh" remove "$worktree"
}

test_chain_worktree_parks_docs_when_more_files_have_local_edits_than_a_pipe_holds() {
  local repo base worktree docs file_number files_beyond_one_pipe_buffer=2000
  repo=$(new_repo); commit_files "$repo" "code" src/a.py
  mkdir -p "$repo/docs"
  for file_number in $(seq 1 "$files_beyond_one_pipe_buffer"); do echo "first" > "$repo/docs/page-$file_number.md"; done
  git -C "$repo" add docs; git -C "$repo" commit -q -m "many pages"
  base=$(git -C "$repo" rev-parse HEAD)
  worktree=$(in_repo "$repo" "$HOOKS/chain-worktree.sh" create "$base")
  for file_number in $(seq 1 "$files_beyond_one_pipe_buffer"); do echo "documented" >> "$worktree/docs/page-$file_number.md"; done
  git -C "$worktree" commit -q -a -m "docs: sync" -m "Docs-Sync: $base"
  docs=$(git -C "$worktree" rev-parse HEAD)
  for file_number in $(seq 1 "$files_beyond_one_pipe_buffer"); do echo "someone else is editing" >> "$repo/docs/page-$file_number.md"; done
  expect_exit 3 "landing is refused when two thousand of the docs' files have local edits" in_repo "$repo" "$HOOKS/chain-worktree.sh" land "$base" "$docs"
  in_repo "$repo" "$HOOKS/chain-worktree.sh" remove "$worktree"
}

test_chain_worktree_lands_a_docs_commit_made_outside_a_chain_worktree() {
  local repo base docs
  repo=$(new_repo); commit_files "$repo" "code" src/a.py docs/a.md
  base=$(git -C "$repo" rev-parse HEAD)
  git -C "$repo" checkout -q -b documentation
  commit_files "$repo" "docs: sync" docs/a.md
  docs=$(git -C "$repo" rev-parse HEAD)
  git -C "$repo" checkout -q -
  expect_exit 0 "landing succeeds when the folder for chain worktrees does not exist yet" in_repo "$repo" "$HOOKS/chain-worktree.sh" land "$base" "$docs"
}

test_chain_worktree_says_so_when_a_docs_commit_changes_nothing() {
  local repo base worktree docs
  repo=$(new_repo); commit_files "$repo" "code" src/a.py
  base=$(git -C "$repo" rev-parse HEAD)
  worktree=$(in_repo "$repo" "$HOOKS/chain-worktree.sh" create "$base")
  git -C "$worktree" commit -q --allow-empty -m "docs: sync" -m "Docs-Sync: $base"
  docs=$(git -C "$worktree" rev-parse HEAD)
  expect_exit 4 "landing a docs commit that changes nothing has its own exit code, not the usage one" in_repo "$repo" "$HOOKS/chain-worktree.sh" land "$base" "$docs"
  expect_output "$(git -C "$repo" rev-parse --short "$base")" "and the branch is left where it was" git -C "$repo" rev-parse --short HEAD
  in_repo "$repo" "$HOOKS/chain-worktree.sh" remove "$worktree"
}

test_chain_worktree_prints_its_usage_when_an_argument_is_missing() {
  local repo
  repo=$(new_repo); commit_files "$repo" "code" src/a.py
  expect_exit 2 "land with one argument missing is a usage error" in_repo "$repo" "$HOOKS/chain-worktree.sh" land HEAD
  expect_error_message "usage: chain-worktree.sh" "land with one argument missing prints the usage line" in_repo "$repo" "$HOOKS/chain-worktree.sh" land HEAD
  expect_error_message "usage: chain-worktree.sh" "create with no commit prints the usage line" in_repo "$repo" "$HOOKS/chain-worktree.sh" create
}

# ---- unreviewed-commits.sh and mark-reviewed.sh ----------------------------

test_unreviewed_commits_lists_nothing_when_nothing_is_unpushed() {
  local repo
  repo=$(new_repo_with_remote)
  expect_output "" "nothing unpushed means nothing to review" in_repo "$repo" "$HOOKS/unreviewed-commits.sh" '@{upstream}..HEAD'
}

test_unreviewed_commits_lists_code_oldest_first_and_leaves_documentation_out() {
  local repo first second
  repo=$(new_repo_with_remote)
  commit_files "$repo" "code one" src/a.py; first=$(short_sha "$repo" HEAD)
  commit_files "$repo" "docs" docs/a.md
  commit_files "$repo" "code two" src/b.py; second=$(short_sha "$repo" HEAD)
  expect_output "$first $second" "unpushed code commits are listed oldest first, documentation left out" in_repo "$repo" "$HOOKS/unreviewed-commits.sh" '@{upstream}..HEAD'
}

test_unreviewed_commits_finds_the_same_commits_by_asking_what_no_remote_has() {
  local repo unpushed
  repo=$(repo_with_unreviewed_code); unpushed=$(short_sha "$repo" HEAD)
  expect_output "$unpushed" "a commit no remote has is listed without naming an upstream" in_repo "$repo" "$HOOKS/unreviewed-commits.sh" HEAD --not --remotes
}

test_unreviewed_commits_leaves_out_everything_up_to_a_reviewed_commit() {
  local repo after_the_reviewed_one
  repo=$(repo_with_unreviewed_code)
  in_repo "$repo" "$HOOKS/mark-reviewed.sh" HEAD >/dev/null
  commit_files "$repo" "more code" src/b.py; after_the_reviewed_one=$(short_sha "$repo" HEAD)
  expect_output "$after_the_reviewed_one" "a commit at or before a reviewed one is no longer listed" in_repo "$repo" "$HOOKS/unreviewed-commits.sh" '@{upstream}..HEAD'
}

test_unreviewed_commits_lists_nothing_once_the_tip_is_reviewed() {
  local repo
  repo=$(repo_with_unreviewed_code)
  in_repo "$repo" "$HOOKS/mark-reviewed.sh" HEAD >/dev/null
  expect_output "" "after the tip is reviewed nothing is listed" in_repo "$repo" "$HOOKS/unreviewed-commits.sh" '@{upstream}..HEAD'
}

test_unreviewed_commits_reports_an_unknown_range_as_an_error() {
  local repo
  repo=$(new_repo_with_remote)
  expect_exit 2 "an unknown range is an error, not 'nothing to review'" in_repo "$repo" "$HOOKS/unreviewed-commits.sh" deadbeef..HEAD
  expect_error_message "unknown revision" "git's own words for the error are shown" in_repo "$repo" "$HOOKS/unreviewed-commits.sh" deadbeef..HEAD
}

test_unreviewed_commits_needs_an_argument() {
  local repo
  repo=$(new_repo_with_remote)
  expect_exit 2 "no arguments is a usage error" in_repo "$repo" "$HOOKS/unreviewed-commits.sh"
}

test_mark_reviewed_reports_an_unknown_commit_as_an_error() {
  local repo
  repo=$(new_repo_with_remote)
  expect_exit 2 "marking an unknown commit reviewed is an error" in_repo "$repo" "$HOOKS/mark-reviewed.sh" deadbeef
}

# ---- .githooks/pre-push, the hook git runs from a terminal ------------------

test_terminal_hook_lets_a_push_of_documentation_through() {
  local repo
  repo=$(new_repo_with_remote); commit_files "$repo" "docs" docs/a.md
  expect_exit 0 "a push of documentation only goes through" git -C "$repo" push -q origin HEAD
}

test_terminal_hook_refuses_a_push_holding_unreviewed_code() {
  local repo
  repo=$(repo_with_unreviewed_code)
  expect_exit 1 "a push holding an unreviewed code commit is refused" git -C "$repo" push -q origin HEAD
  expect_error_message "  $(short_sha "$repo" HEAD)" "the refusal lists the commit" git -C "$repo" push -q origin HEAD
}

test_terminal_hook_says_how_to_have_the_commits_reviewed_without_pushing() {
  local repo
  repo=$(repo_with_unreviewed_code)
  expect_error_message "/push-chain origin/" "the refusal names the form of the chain that only reviews" git -C "$repo" push -q origin HEAD
}

test_terminal_hook_honours_the_owners_skip() {
  local repo
  repo=$(repo_with_unreviewed_code)
  expect_exit 0 "SKIP_PUSH_CHAIN=1 lets the push through" env SKIP_PUSH_CHAIN=1 git -C "$repo" push -q origin HEAD
}

test_terminal_hook_skips_only_when_the_variable_is_1() {
  local repo
  repo=$(repo_with_unreviewed_code)
  expect_exit 1 "SKIP_PUSH_CHAIN=0 does not skip the check" env SKIP_PUSH_CHAIN=0 git -C "$repo" push -q origin HEAD
}

test_terminal_hook_lets_a_push_through_once_its_tip_is_reviewed() {
  local repo
  repo=$(repo_with_unreviewed_code)
  in_repo "$repo" "$HOOKS/mark-reviewed.sh" HEAD >/dev/null
  expect_exit 0 "a push goes through once its tip is reviewed" git -C "$repo" push -q origin HEAD
}

test_terminal_hook_refuses_a_new_branch_holding_unreviewed_code() {
  local repo
  repo=$(repo_with_unreviewed_code)
  expect_exit 1 "a push of a new branch holding unreviewed code is refused" git -C "$repo" push -q origin HEAD:refs/heads/feature
}

test_terminal_hook_lets_the_deletion_of_a_remote_branch_through() {
  local repo
  repo=$(new_repo_with_remote)
  SKIP_PUSH_CHAIN=1 git -C "$repo" push -q origin HEAD:refs/heads/feature 2>/dev/null
  commit_files "$repo" "code" src/a.py
  expect_exit 0 "deleting a remote branch is let through, whatever is unreviewed locally" git -C "$repo" push -q origin --delete feature
}

test_terminal_hook_abandons_a_push_when_the_check_itself_fails() {
  local repo missing_commit=1111111111111111111111111111111111111111
  repo=$(new_repo_with_remote); commit_files "$repo" "docs" docs/a.md
  # A reviewed record that points at a commit this clone does not hold: git cannot
  # list anything, so the checker ends in an error.
  mkdir -p "$repo/.git/refs/chain/reviewed"
  echo "$missing_commit" > "$repo/.git/refs/chain/reviewed/$missing_commit"
  expect_exit 1 "a push is abandoned when the check itself fails" git -C "$repo" push -q origin HEAD
  expect_error_message "unreviewed-commits: git could not list" "and the checker's error is shown" git -C "$repo" push -q origin HEAD
}

# Run the terminal hook as git does: the remote's name and address as arguments, one
# line per ref on standard input.
terminal_hook_given() {
  local repo=$1 ref_line=$2
  (cd "$repo" && echo "$ref_line" | .githooks/pre-push origin address-not-used)
}

test_terminal_hook_falls_back_when_the_remotes_commit_was_never_fetched() {
  local repo ref tip never_fetched=1111111111111111111111111111111111111111
  repo=$(repo_with_unreviewed_code)
  ref=$(git -C "$repo" symbolic-ref HEAD); tip=$(git -C "$repo" rev-parse HEAD)
  expect_exit 1 "unreviewed code is still refused when the remote's commit is not in this clone" terminal_hook_given "$repo" "$ref $tip $ref $never_fetched"
  expect_error_message "  $(short_sha "$repo" HEAD)" "and the commit is found by asking what the remote does not have" terminal_hook_given "$repo" "$ref $tip $ref $never_fetched"
}

test_terminal_hook_falls_back_to_nothing_when_only_documentation_is_new() {
  local repo ref tip never_fetched=1111111111111111111111111111111111111111
  repo=$(new_repo_with_remote); commit_files "$repo" "docs" docs/a.md
  ref=$(git -C "$repo" symbolic-ref HEAD); tip=$(git -C "$repo" rev-parse HEAD)
  expect_exit 0 "documentation is let through when the remote's commit is not in this clone" terminal_hook_given "$repo" "$ref $tip $ref $never_fetched"
}

# ---- .claude/hooks/push-gate-status.sh, run when an agent session starts ------

test_gate_status_says_nothing_when_the_gate_is_turned_on() {
  local repo
  repo=$(repo_with_the_gate_turned_on)
  expect_output "" "a clone with the hook turned on is told nothing" in_repo "$repo" "$HOOKS/push-gate-status.sh"
}

test_gate_status_warns_when_the_terminal_hook_is_not_turned_on() {
  local repo
  repo=$(new_repo)
  expect_exit 0 "a clone without the hook still starts its session" in_repo "$repo" "$HOOKS/push-gate-status.sh"
  expect_stdout_holding "git config core.hooksPath .githooks" "and is told the command that turns it on" in_repo "$repo" "$HOOKS/push-gate-status.sh"
}

test_gate_status_warns_when_the_hooks_path_points_elsewhere() {
  local repo
  repo=$(new_repo)
  git -C "$repo" config core.hooksPath some/other/folder
  expect_stdout_holding "git config core.hooksPath .githooks" "a hooks path that is not .githooks is warned about too" in_repo "$repo" "$HOOKS/push-gate-status.sh"
}

# ---- ways unreviewed code could slip past the gate ---------------------------

test_changed_files_of_a_merge_include_what_the_merge_discarded() {
  local repo
  repo=$(new_repo); commit_files "$repo" "base" src/shared.py
  git -C "$repo" checkout -q -b theirs
  commit_files "$repo" "their change" src/shared.py
  git -C "$repo" checkout -q -
  commit_files "$repo" "our change" docs/ours.md
  git -C "$repo" merge -q -s ours theirs -m "merge, keeping only our side"
  expect_output "src/shared.py" "a merge that throws away the other side's change lists the file it threw away" in_repo "$repo" "$HOOKS/changed-files.sh" HEAD
}

test_changed_files_of_a_merge_name_both_ends_of_a_rename() {
  local repo
  repo=$(new_repo); commit_files "$repo" "base" src/base.py
  git -C "$repo" checkout -q -b feature
  git -C "$repo" mv src/base.py src/moved.py && git -C "$repo" commit -q -m "rename"
  git -C "$repo" checkout -q -
  commit_files "$repo" "main moves on" docs/main.md
  git -C "$repo" merge -q --no-ff feature -m "merge the rename"
  expect_output "src/base.py src/moved.py" "a merged rename lists the old path and the new one" in_repo "$repo" "$HOOKS/changed-files.sh" HEAD
}

test_is_skippable_commit_reports_a_failed_search_as_an_error() {
  local repo broken_tools
  repo=$(new_repo); commit_files "$repo" "code" src/a.py
  broken_tools=$(mktemp -d "$SCRATCH_ROOT/tools.XXXXXX")
  printf '#!/bin/sh\nexit 2\n' > "$broken_tools/grep"; chmod +x "$broken_tools/grep"
  expect_exit 2 "a search that breaks is an error, not 'only documentation'" in_repo "$repo" env PATH="$broken_tools:$PATH" "$HOOKS/is-skippable-commit.sh" HEAD
}

repo_with_the_gate_turned_on() {
  local repo
  repo=$(new_repo)
  mkdir -p "$repo/.githooks" && cp "$REPO_ROOT/.githooks/pre-push" "$repo/.githooks/pre-push"
  git -C "$repo" config core.hooksPath .githooks
  echo "$repo"
}

test_gate_status_warns_when_the_hook_file_is_missing() {
  local repo
  repo=$(repo_with_the_gate_turned_on); rm "$repo/.githooks/pre-push"
  expect_stdout_holding ".githooks/pre-push is missing" "a clone whose hook file is missing is told so" in_repo "$repo" "$HOOKS/push-gate-status.sh"
}

test_gate_status_warns_when_the_hook_file_cannot_be_run() {
  local repo
  repo=$(repo_with_the_gate_turned_on); chmod -x "$repo/.githooks/pre-push"
  expect_stdout_holding "chmod +x .githooks/pre-push" "a clone whose hook file cannot be run is told how to fix it" in_repo "$repo" "$HOOKS/push-gate-status.sh"
}

test_pre_push_refuses_a_tag_that_names_no_commit() {
  local repo
  repo=$(new_repo_with_remote)
  git -C "$repo" tag a-file "$(git -C "$repo" rev-parse HEAD:src/base.py)"
  expect_exit 1 "a tag that names a file, not a commit, is refused" git -C "$repo" push -q origin a-file
  expect_error_message "does not name a commit" "and the refusal says why" git -C "$repo" push -q origin a-file
}

test_pre_push_refuses_when_any_of_several_refs_is_unreviewed() {
  local repo
  repo=$(repo_with_unreviewed_code)
  git -C "$repo" branch bad HEAD
  git -C "$repo" branch good HEAD~1
  expect_exit 1 "unreviewed code on the first of two refs is refused" git -C "$repo" push -q origin bad good
}

# A repo about to push documentation only, so the push chain lets it through, holding a
# project whose `npm run check` does what the given shell command does.
repo_whose_project_check_runs() {
  local check_command=$1 repo
  repo=$(new_repo_with_remote); commit_files "$repo" "docs" docs/a.md
  printf '{ "scripts": { "check": "%s" } }\n' "$check_command" > "$repo/package.json"
  mkdir "$repo/node_modules"
  echo "$repo"
}

test_pre_push_lets_a_push_through_when_the_projects_checks_pass() {
  local repo
  repo=$(repo_whose_project_check_runs "true")
  expect_exit 0 "a push goes through when npm run check passes" git -C "$repo" push -q origin HEAD
}

test_pre_push_refuses_a_push_when_the_projects_checks_fail() {
  local repo
  repo=$(repo_whose_project_check_runs "echo the linter found a problem && false")
  expect_exit 1 "a push is refused when npm run check fails" git -C "$repo" push -q origin HEAD
  expect_error_message "the linter found a problem" "and the failing output is shown" git -C "$repo" push -q origin HEAD
  expect_error_message "npm run check failed" "and the refusal says what failed" git -C "$repo" push -q origin HEAD
}

test_pre_push_refuses_a_push_when_the_projects_packages_are_not_installed() {
  local repo
  repo=$(repo_whose_project_check_runs "true"); rmdir "$repo/node_modules"
  expect_exit 1 "a push is refused when node_modules is missing" git -C "$repo" push -q origin HEAD
  expect_error_message "npm install" "and the refusal says to install" git -C "$repo" push -q origin HEAD
}

test_pre_push_runs_the_projects_checks_even_with_the_owners_skip() {
  local repo
  repo=$(repo_whose_project_check_runs "false")
  expect_exit 1 "SKIP_PUSH_CHAIN=1 does not skip npm run check" env SKIP_PUSH_CHAIN=1 git -C "$repo" push -q origin HEAD
}

test_pre_push_runs_no_project_check_when_only_a_branch_is_deleted() {
  local repo
  repo=$(repo_whose_project_check_runs "false")
  SKIP_PUSH_CHAIN=1 git -C "$repo" -c core.hooksPath=/dev/null push -q origin HEAD:refs/heads/doomed
  expect_exit 0 "deleting a remote branch runs no check" git -C "$repo" push -q origin :doomed
}

# ---- mark-ready.sh and finished-branches.sh, which branches the chain may gather ----

# A repository whose first branch holds one commit and ignores the chain's worktrees, as this one does.
new_repo_with_a_base() {
  local repo
  repo=$(new_repo)
  echo ".chain-worktrees/" > "$repo/.gitignore"
  commit_files "$repo" "base" src/base.py .gitignore
  echo "$repo"
}

base_branch_of() { git -C "$1" branch --show-current; }

# Starts <branch> with one new commit, checked out in a worktree of its own; prints that worktree.
add_branch_in_a_worktree() {
  local repo=$1 branch=$2 worktree
  worktree=$(mktemp -d "$SCRATCH_ROOT/worktree.XXXXXX")
  git -C "$repo" worktree add -q -b "$branch" "$worktree" HEAD
  commit_files "$worktree" "work on $branch" "src/$(basename "$worktree").py"
  echo "$worktree"
}

# The same, and then marked ready as the agent that finished it would.
add_branch_marked_ready() {
  local repo=$1 branch=$2 worktree
  worktree=$(add_branch_in_a_worktree "$repo" "$branch")
  mark_ready "$repo" "$branch"
  echo "$worktree"
}

mark_ready() { in_repo "$1" "$HOOKS/mark-ready.sh" "$2" >/dev/null; }

finished_branches() { in_repo "$1" "$HOOKS/finished-branches.sh" "$(base_branch_of "$1")"; }

# Tabs are shown as @, so that an expected line can be read.
finished_branches_readable() { finished_branches "$1" | tr '\t' '@'; }

line_for_branch() { finished_branches_readable "$1" | awk -F'@' -v branch="$2" '$2 == branch'; }

# Runs a command, a shell function included, with <folder> first on the PATH.
with_tools_first() { (PATH="$1:$PATH"; shift; "$@"); }

# A folder to put first on the PATH: its git fails at one subcommand and is the real git otherwise.
tools_where_git_fails_at() {
  local failing_subcommand=$1 broken_tools
  broken_tools=$(mktemp -d "$SCRATCH_ROOT/tools.XXXXXX")
  printf '#!/bin/sh\ncase " $* " in *" %s "*) exit 128 ;; esac\nexec "%s" "$@"\n' \
    "$failing_subcommand" "$(command -v git)" > "$broken_tools/git"
  chmod +x "$broken_tools/git"
  echo "$broken_tools"
}

test_mark_ready_records_the_tip_of_the_branch_it_is_given() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_in_a_worktree "$repo" build/package >/dev/null
  expect_output "build/package $(short_sha "$repo" build/package)" "marking a branch ready prints the branch and the commit marked" \
    in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
}

test_mark_ready_marks_the_current_branch_when_none_is_named() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_in_a_worktree "$repo" build/package)
  in_repo "$worktree" "$HOOKS/mark-ready.sh" >/dev/null
  expect_output "ready@build/package@1" "a branch marked from inside its own worktree is ready" \
    line_for_branch "$repo" build/package
}

test_mark_ready_reports_an_unknown_branch_as_an_error() {
  local repo
  repo=$(new_repo_with_a_base)
  expect_exit 2 "marking a branch that does not exist is an error" in_repo "$repo" "$HOOKS/mark-ready.sh" no-such-branch
}

test_mark_ready_shows_gits_own_reason_when_the_mark_cannot_be_written() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_in_a_worktree "$repo" build/package >/dev/null
  mkdir -p "$repo/.git/refs/chain/ready/build"; : > "$repo/.git/refs/chain/ready/build/package.lock"
  expect_error_message ".lock" "a mark blocked by a lock file names the lock, as git does" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
}

# A branch in a worktree of its own whose project's `npm run check` does what the given
# shell command does, with its packages "installed". Prints the worktree.
add_branch_whose_project_check_runs() {
  local repo=$1 branch=$2 check_command=$3 worktree
  worktree=$(mktemp -d "$SCRATCH_ROOT/worktree.XXXXXX")
  git -C "$repo" worktree add -q -b "$branch" "$worktree" HEAD
  printf '{"name":"x","version":"0.0.0","scripts":{"check":"%s"}}\n' "$check_command" > "$worktree/package.json"
  echo "node_modules/" >> "$worktree/.gitignore"
  git -C "$worktree" add package.json .gitignore; git -C "$worktree" commit -q -m "a project on $branch"
  mkdir "$worktree/node_modules"
  echo "$worktree"
}

test_mark_ready_marks_a_branch_whose_project_check_passes() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_whose_project_check_runs "$repo" build/package "true" >/dev/null
  expect_exit 0 "a branch whose npm run check passes is marked" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
  expect_output "ready@build/package@1" "and it is then listed as ready" line_for_branch "$repo" build/package
}

test_mark_ready_refuses_a_branch_whose_project_check_fails() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_whose_project_check_runs "$repo" build/package "echo the linter found a problem && false" >/dev/null
  expect_exit 1 "a branch whose npm run check fails is not marked" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
  expect_error_message "npm run check failed" "and the refusal says what failed" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
  expect_stdout_holding "held@build/package@no agent has marked it ready" "and the branch stays held" line_for_branch "$repo" build/package
}

test_mark_ready_refuses_a_project_whose_packages_are_not_installed() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_whose_project_check_runs "$repo" build/package "true")
  rmdir "$worktree/node_modules"
  expect_exit 1 "a project that cannot be checked is not marked" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
  expect_error_message "npm install" "and the refusal says to install" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
}

test_mark_ready_refuses_a_project_with_uncommitted_work() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_whose_project_check_runs "$repo" build/package "true")
  echo "half done" > "$worktree/src/unfinished.py"
  expect_exit 1 "a project with uncommitted work is not marked" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
  expect_error_message "uncommitted work" "and the refusal says the check would not be of the commit" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
}

test_mark_ready_refuses_a_project_no_worktree_has_checked_out() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_whose_project_check_runs "$repo" build/package "true")
  git -C "$repo" worktree remove --force "$worktree"
  expect_exit 1 "a project that is checked out nowhere cannot be checked, so is not marked" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
  expect_error_message "not checked out" "and the refusal says where to check it out" in_repo "$repo" "$HOOKS/mark-ready.sh" build/package
}

test_finished_branches_calls_a_marked_clean_branch_ready() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_marked_ready "$repo" build/package >/dev/null
  expect_output "ready@build/package@1" "a marked branch in a clean worktree is ready, with its count of new commits" \
    line_for_branch "$repo" build/package
}

test_finished_branches_holds_a_branch_no_agent_has_marked_ready() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_in_a_worktree "$repo" build/package >/dev/null
  expect_stdout_holding "held@build/package@no agent has marked it ready" "a clean branch nobody marked is held" \
    line_for_branch "$repo" build/package
}

test_finished_branches_holds_a_branch_that_moved_after_it_was_marked() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  commit_files "$worktree" "more work" src/later.py
  expect_stdout_holding "held@build/package@it has moved since it was marked ready" "a branch with a commit newer than its mark is held" \
    line_for_branch "$repo" build/package
}

test_finished_branches_offers_a_marked_branch_no_worktree_has_checked_out() {
  local repo
  repo=$(new_repo_with_a_base)
  git -C "$repo" checkout -q -b build/parked; commit_files "$repo" "finished work" src/parked.py
  git -C "$repo" checkout -q -
  mark_ready "$repo" build/parked
  expect_output "ready@build/parked@1" "a marked branch needs no worktree to be ready" \
    line_for_branch "$repo" build/parked
}

test_finished_branches_holds_a_branch_with_uncommitted_work() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  echo "half done" > "$worktree/src/unfinished.py"
  expect_stdout_holding "held@build/package@uncommitted work" "a marked branch with uncommitted work is held" \
    line_for_branch "$repo" build/package
}

test_finished_branches_holds_a_branch_with_more_uncommitted_files_than_a_pipe_holds() {
  local repo worktree file_number files_beyond_one_pipe_buffer=2000
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  for file_number in $(seq 1 "$files_beyond_one_pipe_buffer"); do : > "$worktree/src/unfinished-$file_number.py"; done
  expect_stdout_holding "held@build/package@uncommitted work" "a marked branch with two thousand uncommitted files is held" \
    line_for_branch "$repo" build/package
}

test_finished_branches_holds_a_branch_whose_worktree_folder_is_gone() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  rm -rf "$worktree"
  expect_stdout_holding "held@build/package@git cannot read its worktree" "a marked branch whose worktree folder was deleted is held" \
    line_for_branch "$repo" build/package
}

# The scratch worktrees sit inside this repository, in a folder it ignores. Without its own
# .git file, git answers for this repository instead, and finds nothing uncommitted.
test_finished_branches_holds_a_branch_whose_worktree_is_no_longer_a_checkout() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  rm "$worktree/.git"; echo "half done" > "$worktree/src/unfinished.py"
  expect_stdout_holding "held@build/package@git cannot read its worktree" "a marked branch whose worktree lost its .git file is held" \
    line_for_branch "$repo" build/package
}

test_finished_branches_holds_a_branch_with_a_push_chain_open() {
  local repo worktree
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  in_repo "$worktree" "$HOOKS/chain-worktree.sh" create HEAD >/dev/null
  expect_stdout_holding "held@build/package@a push chain is open" "a marked branch with a push chain open on it is held" \
    line_for_branch "$repo" build/package
}

test_finished_branches_holds_a_branch_with_more_open_chains_than_a_pipe_holds() {
  local repo worktree chain_number chains_beyond_one_pipe_buffer=1000
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  for chain_number in $(seq 1 "$chains_beyond_one_pipe_buffer"); do mkdir -p "$worktree/.chain-worktrees/abandoned-chain-$chain_number"; done
  expect_stdout_holding "held@build/package@a push chain is open" "a marked branch with a thousand chain folders is held" \
    line_for_branch "$repo" build/package
}

test_finished_branches_never_offers_a_branch_named_local() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_marked_ready "$repo" local/private-history >/dev/null
  expect_stdout_holding "held@local/private-history@its name starts with local/" "a marked, clean branch under local/ is held all the same" \
    line_for_branch "$repo" local/private-history
}

test_finished_branches_never_offers_a_release_branch_an_earlier_run_made() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_marked_ready "$repo" release/2026-01-01-abc1234 >/dev/null
  expect_stdout_holding "held@release/2026-01-01-abc1234@it is a release branch" "a marked, clean release branch left by an earlier run is held" \
    line_for_branch "$repo" release/2026-01-01-abc1234
}

test_finished_branches_names_a_branch_plainly_when_a_tag_shares_its_name() {
  local repo
  repo=$(new_repo_with_a_base); add_branch_marked_ready "$repo" shared-name >/dev/null
  git -C "$repo" tag shared-name "$(base_branch_of "$repo")"
  expect_output "ready@shared-name@1" "a tag of the same name does not change the branch's line" \
    finished_branches_readable "$repo"
}

test_finished_branches_reports_a_branch_it_cannot_count_as_an_error() {
  local repo commit_that_does_not_exist=1111111111111111111111111111111111111111
  repo=$(new_repo_with_a_base)
  echo "$commit_that_does_not_exist" > "$repo/.git/refs/heads/broken"
  expect_exit 2 "a branch naming a commit that does not exist is an error" finished_branches "$repo"
}

test_finished_branches_reports_a_failed_listing_as_an_error() {
  local repo broken_tools
  repo=$(new_repo_with_a_base); add_branch_marked_ready "$repo" build/package >/dev/null
  broken_tools=$(tools_where_git_fails_at for-each-ref)
  expect_exit 2 "a listing git cannot make is an error, not an empty list" \
    in_repo "$repo" env PATH="$broken_tools:$PATH" "$HOOKS/finished-branches.sh" "$(base_branch_of "$repo")"
}

test_finished_branches_holds_a_branch_when_git_cannot_list_the_worktrees() {
  local repo worktree broken_tools
  repo=$(new_repo_with_a_base); worktree=$(add_branch_marked_ready "$repo" build/package)
  echo "half done" > "$worktree/src/unfinished.py"
  broken_tools=$(tools_where_git_fails_at worktree)
  expect_stdout_holding "held@build/package@git cannot list the worktrees" "a marked branch is held when its worktree cannot be looked up" \
    with_tools_first "$broken_tools" line_for_branch "$repo" build/package
}

test_mark_ready_says_so_when_an_old_mark_is_in_the_way() {
  local repo
  repo=$(new_repo_with_a_base)
  git -C "$repo" update-ref refs/chain/ready/topic HEAD
  add_branch_in_a_worktree "$repo" topic/part >/dev/null
  expect_exit 2 "a mark that cannot be written is an error with the script's own exit code" in_repo "$repo" "$HOOKS/mark-ready.sh" topic/part
  expect_error_message "an old mark may be in the way" "and the message says what to look for" in_repo "$repo" "$HOOKS/mark-ready.sh" topic/part
}

test_finished_branches_leaves_out_the_base_and_a_branch_with_nothing_new() {
  local repo
  repo=$(new_repo_with_a_base)
  git -C "$repo" branch build/not-started
  expect_output "" "the base and a branch with no new commit are not listed" finished_branches "$repo"
}

test_finished_branches_reports_an_unknown_base_as_an_error() {
  local repo
  repo=$(new_repo_with_a_base)
  expect_exit 2 "an unknown base is an error, not an empty list" in_repo "$repo" "$HOOKS/finished-branches.sh" no-such-branch
}

# ---- run every test ---------------------------------------------------------

for test_function in $(declare -F | awk '{print $3}' | grep '^test_'); do
  "$test_function"
done

if [ "$failures" -gt 0 ]; then
  echo "$failures test(s) failed"; exit 1
fi
echo "all tests passed"
