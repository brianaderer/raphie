#!/usr/bin/env bash
# Mark a branch as finished, so that /push-chain may gather it (finished-branches.sh).
# Run by the agent that did the work, once the work is committed and its own checks
# pass; never on another agent's branch. The mark names the branch's newest commit:
# a later commit on the branch leaves it unmarked again until it is marked anew.
#
#   mark-ready.sh [<branch>]     the current branch when none is given
#
# Prints the branch and the commit marked. Exit 2 when there is no such branch.
# The mark is a local ref, refs/chain/ready/<branch>, which git never pushes.
set -euo pipefail

error_exit_code=2
branch=${1:-$(git branch --show-current)}

tip=$(git rev-parse --verify --quiet "refs/heads/$branch^{commit}") || {
  echo "mark-ready: no such branch: ${branch:-(not on a branch)}" >&2
  exit "$error_exit_code"
}
git update-ref "refs/chain/ready/$branch" "$tip"
echo "$branch $(git rev-parse --short "$tip")"
