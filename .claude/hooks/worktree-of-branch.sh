#!/usr/bin/env bash
# Print the path of the worktree that has <branch> checked out, or nothing when none has.
# A worktree in the middle of a rebase counts as having no branch checked out.
#
#   worktree-of-branch.sh <branch>
#
# Fails with git's own exit code when git cannot list the worktrees, so that a caller
# never reads a failed listing as "no worktree".
set -euo pipefail
[ $# -eq 1 ] || { echo "usage: worktree-of-branch.sh <branch>" >&2; exit 2; }

git worktree list --porcelain | awk -v ref="refs/heads/$1" '
  $1 == "worktree" { path = substr($0, 10) }
  $1 == "branch" && $2 == ref { print path }'
