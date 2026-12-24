#!/usr/bin/env bash
# Mark a branch as finished, so that /push-chain may gather it (finished-branches.sh).
# Run by the agent that did the work, once the work is committed; never on another
# agent's branch. The mark names the branch's newest commit: a later commit on the
# branch leaves it unmarked again until it is marked anew.
#
#   mark-ready.sh [<branch>]     the current branch when none is given
#
# A branch that holds a project (a package.json) is marked only when `npm run check`
# passes in the worktree that has it checked out, with nothing uncommitted there: a
# branch that fails its own checks would only stop the release that gathered it.
#
# Prints the branch and the commit marked. Exit 1 when the branch is refused; exit 2
# when there is no such branch or git cannot write the mark.
# The mark is a local ref, refs/chain/ready/<branch>, which git never pushes.
set -euo pipefail

hooks_dir=$(cd "$(dirname "$0")" && pwd)
refused_exit_code=1
error_exit_code=2
branch=${1:-$(git branch --show-current)}

exit_with_error() {
  echo "mark-ready: $1" >&2
  exit "$error_exit_code"
}

refuse() {
  echo "mark-ready: $1 Not marked." >&2
  exit "$refused_exit_code"
}

has_a_project() {
  git cat-file -e "$tip:package.json" 2>/dev/null
}

# The checks run on the files of a worktree, so they are the commit's own only when a
# worktree has the branch checked out and nothing in it is uncommitted.
require_the_projects_checks_to_pass() {
  local worktree
  worktree=$("$hooks_dir/worktree-of-branch.sh" "$branch") || exit_with_error "git cannot list the worktrees"
  [ -n "$worktree" ] ||
    refuse "$branch holds a project but is not checked out in any worktree, so its checks cannot run."
  [ -z "$(git -C "$worktree" status --porcelain)" ] ||
    refuse "uncommitted work in $worktree: the checks would not be of the commit being marked."
  [ -d "$worktree/node_modules" ] ||
    refuse "the project's packages are not installed in $worktree, so its checks cannot run. Run: npm install"
  (cd "$worktree" && npm run --silent check) >&2 ||
    refuse "npm run check failed in $worktree (the linter, the type check, the tests or the build)."
}

tip=$(git rev-parse --verify --quiet "refs/heads/$branch^{commit}") ||
  exit_with_error "no such branch: ${branch:-(not on a branch)}"

if has_a_project; then
  require_the_projects_checks_to_pass
fi

# Git's own message is left to reach the caller: it names what is in the way.
git update-ref "refs/chain/ready/$branch" "$tip" ||
  exit_with_error "could not record the mark; an old mark may be in the way (git for-each-ref refs/chain/ready)"
echo "$branch $(git rev-parse --short "$tip")"
