#!/usr/bin/env bash
# Print which local branches /push-chain may gather into one push, and which it must
# leave where they are. One line per branch that holds commits <base> does not have,
# tab-separated:
#
#   ready<TAB><branch><TAB><number of commits new to base>
#   held<TAB><branch><TAB><why it is left out>
#
#   finished-branches.sh [<base>]     <base> is `main` when not given
#
# A branch is ready when the agent that worked on it has marked its newest commit ready
# (mark-ready.sh) and, if a worktree has it checked out, nothing there is uncommitted
# and no push chain is open in it. Nothing is guessed: a branch nobody marked is held.
# It reads; it merges nothing. Exit 2 when the base is unknown or git cannot list or
# count the branches, so an error is never read as "nothing".
set -euo pipefail

error_exit_code=2
never_leaves_this_machine='local/*'
made_by_an_earlier_run='release/*'
base=${1:-main}

exit_with_error() {
  echo "finished-branches: $1" >&2
  exit "$error_exit_code"
}

git rev-parse --verify --quiet "$base^{commit}" >/dev/null || exit_with_error "no such base: $base"

list_branches_ahead_of_base() {
  local branches branch new_commits
  branches=$(git for-each-ref --format='%(refname:lstrip=2)' refs/heads) \
    || exit_with_error "could not list the branches"
  for branch in $branches; do
    new_commits=$(git rev-list --count "$base..refs/heads/$branch" 2>/dev/null) \
      || exit_with_error "could not count the commits on $branch"
    [ "$new_commits" -gt 0 ] || continue
    describe_branch "$branch" "$new_commits"
  done
}

describe_branch() {
  local branch=$1 new_commits=$2 reason
  reason=$(reason_to_hold "$branch")
  if [ -z "$reason" ]; then
    printf 'ready\t%s\t%s\n' "$branch" "$new_commits"
  else
    printf 'held\t%s\t%s\n' "$branch" "$reason"
  fi
}

# Prints the first reason the branch is left out, or nothing when it may be gathered.
reason_to_hold() {
  local branch=$1 reason
  reason=$(reason_in_its_name "$branch")
  [ -n "$reason" ] || reason=$(reason_in_its_mark "$branch")
  [ -n "$reason" ] || reason=$(reason_in_its_worktree "$branch")
  echo "$reason"
}

reason_in_its_name() {
  # shellcheck disable=SC2254  # the two names are patterns on purpose
  case "$1" in
    $never_leaves_this_machine) echo "its name starts with local/, so it never leaves this machine" ;;
    $made_by_an_earlier_run)    echo "it is a release branch an earlier run made" ;;
  esac
}

reason_in_its_mark() {
  local branch=$1 marked tip
  marked=$(git rev-parse --verify --quiet "refs/chain/ready/$branch" || true)
  tip=$(git rev-parse "refs/heads/$branch")
  if [ -z "$marked" ]; then
    echo "no agent has marked it ready (.claude/hooks/mark-ready.sh)"
  elif [ "$marked" != "$tip" ]; then
    echo "it has moved since it was marked ready at $(git rev-parse --short "$marked")"
  fi
}

# With no worktree on the branch, the mark alone decides. A worktree in the middle of a
# rebase counts as having no branch checked out.
reason_in_its_worktree() {
  local worktree changes
  if ! worktree=$(worktree_holding "$1"); then
    echo "git cannot list the worktrees"
    return
  fi
  [ -n "$worktree" ] || return 0
  # Without its own .git, git would answer for whatever checkout encloses the folder.
  # The list is kept whole before it is judged: a reader that stops at the first line
  # ends git early, and a git ended early would read as "nothing uncommitted".
  if [ ! -e "$worktree/.git" ] || ! changes=$(git -C "$worktree" status --porcelain 2>/dev/null); then
    echo "git cannot read its worktree, $worktree"
  elif [ -n "$changes" ]; then
    echo "uncommitted work in $worktree"
  elif has_a_push_chain_open "$worktree"; then
    echo "a push chain is open in $worktree"
  fi
}

worktree_holding() {
  git worktree list --porcelain | awk -v ref="refs/heads/$1" '
    $1 == "worktree" { path = substr($0, 10) }
    $1 == "branch" && $2 == ref { print path }'
}

# chain-worktree.sh keeps each open chain in a folder of its own under .chain-worktrees/.
has_a_push_chain_open() {
  [ -n "$(find "$1/.chain-worktrees" -mindepth 1 -maxdepth 1 -type d 2>/dev/null)" ]
}

list_branches_ahead_of_base
