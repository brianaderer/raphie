#!/usr/bin/env bash
# Isolation for /push-chain: the chain works on the commits about to be pushed, in its own worktree,
# so other work going on in the main folder never leaks in, and lands its
# documentation commit back without touching anything else staged there.
#
#   chain-worktree.sh create <sha>          print the path of a new worktree at <sha>
#   chain-worktree.sh land <base> <docs>    apply <docs> (made on top of <base>) to the
#                                           current branch, committing only its paths;
#                                           print the new commit. Exit 3 after parking
#                                           <docs> on a branch if those paths have local
#                                           edits; exit 4 if <docs> changes nothing
#   chain-worktree.sh remove <path>         delete the worktree
set -euo pipefail

usage_exit_code=2
parked_exit_code=3
nothing_to_land_exit_code=4
message_file=""   # script-level so the exit trap can still see it

# Every git call below works on the checkout the script was started in, from its root.
cd "$(git rev-parse --show-toplevel)"
worktrees_dir="$PWD/.chain-worktrees"

exit_with_usage() {
  echo "usage: chain-worktree.sh create <sha> | land <base> <docs> | remove <path>" >&2
  exit "$usage_exit_code"
}

create_worktree() {
  local sha=$1 path
  path="$worktrees_dir/$(git rev-parse --short "$sha")-$$"
  mkdir -p "$worktrees_dir"
  git worktree add --quiet --detach "$path" "$sha"
  echo "$path"
}

# The list is kept whole before it is judged: a reader that stops at its first line
# ends git early, which would read as "no local edits".
has_local_edits() {
  [ -n "$(git status --porcelain -- "$@")" ]
}

park_on_branch_and_exit() {
  local base=$1 docs=$2 branch
  branch="docs-sync/$(git rev-parse --short "$base")"
  git branch --force "$branch" "$docs"
  echo "parked: $branch" >&2
  exit "$parked_exit_code"
}

land_docs_commit() {
  local base=$1 docs=$2 path paths=()
  while IFS= read -r path; do paths+=("$path"); done < <(git diff --name-only "$base" "$docs")
  [ "${#paths[@]}" -gt 0 ] || { echo "land: $docs changes nothing" >&2; exit "$nothing_to_land_exit_code"; }
  has_local_edits "${paths[@]}" && park_on_branch_and_exit "$base" "$docs"
  mkdir -p "$worktrees_dir"
  message_file=$(mktemp "$worktrees_dir/message.XXXXXX")
  trap 'rm -f "$message_file"' EXIT
  git log -1 --format=%B "$docs" > "$message_file"
  git diff --binary "$base" "$docs" | git apply
  # New files must be known to git before a path-limited commit will take them.
  git add --intent-to-add -- "${paths[@]}"
  git commit --quiet --only --file "$message_file" -- "${paths[@]}"
  git rev-parse --short HEAD
}

remove_worktree() {
  git worktree remove --force "$1"
}

action=${1:-}
[ $# -gt 0 ] && shift
case "$action $#" in
  "create 1") create_worktree "$1" ;;
  "land 2")   land_docs_commit "$1" "$2" ;;
  "remove 1") remove_worktree "$1" ;;
  *)          exit_with_usage ;;
esac
