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
# A branch is ready when a worktree has it checked out with nothing uncommitted and no
# push chain open in it. Everything else is held: this script cannot tell finished work
# from abandoned work, so it offers only what somebody is plainly keeping in order.
# It reads; it merges nothing. Exit 2 on error, so an error is never read as "nothing".
set -euo pipefail

error_exit_code=2
never_leaves_this_machine='local/*'
made_by_an_earlier_run='release/*'
base=${1:-main}

git rev-parse --verify --quiet "$base^{commit}" >/dev/null || {
  echo "finished-branches: no such base: $base" >&2
  exit "$error_exit_code"
}

list_branches_ahead_of_base() {
  local branch new_commits
  for branch in $(git for-each-ref --format='%(refname:short)' refs/heads); do
    new_commits=$(git rev-list --count "$base..$branch")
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

# Prints why the branch is left out, or nothing when it may be gathered.
reason_to_hold() {
  local branch=$1 worktree
  # shellcheck disable=SC2254  # the two names are patterns on purpose
  case "$branch" in
    $never_leaves_this_machine) echo "its name starts with local/, so it never leaves this machine"; return ;;
    $made_by_an_earlier_run)    echo "it is a release branch an earlier run made"; return ;;
  esac
  worktree=$(worktree_holding "$branch")
  if [ -z "$worktree" ]; then
    echo "not checked out in any worktree, so nobody is vouching for it"
  elif has_uncommitted_work "$worktree"; then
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

has_uncommitted_work() {
  git -C "$1" status --porcelain | grep -q .
}

# chain-worktree.sh keeps each open chain in a folder of its own under .chain-worktrees/.
has_a_push_chain_open() {
  [ -d "$1/.chain-worktrees" ] && find "$1/.chain-worktrees" -mindepth 1 -maxdepth 1 -type d | grep -q .
}

list_branches_ahead_of_base
