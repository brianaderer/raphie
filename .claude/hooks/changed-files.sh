#!/usr/bin/env bash
# Print the paths a commit changed, one per line. A rename prints both its old path
# and its new one. A merge commit prints two things: what differs from its first
# parent (the branch it was merged into), and what differs from the merge git would
# have made by itself. The second catches a merge that threw the other side's work
# away, which looks like "no change" against the first parent.
# Exit 2 with a message when the commit doesn't exist, so callers never mistake
# an error for an answer.
set -euo pipefail
sha="${1:-HEAD}"

if ! git rev-parse --verify --quiet "$sha^{commit}" >/dev/null; then
  echo "changed-files: no such commit: $sha" >&2
  exit 2
fi

is_merge_commit() {
  git rev-parse --verify --quiet "$sha^2" >/dev/null
}

changes_against_the_first_parent() {
  git diff --no-renames --name-only "$sha^1" "$sha"
}

changes_against_the_merge_git_would_have_made() {
  git show --remerge-diff --no-renames --name-only --format= "$sha"
}

if is_merge_commit; then
  { changes_against_the_first_parent; changes_against_the_merge_git_would_have_made; } | sort -u | sed '/^$/d'
else
  git diff-tree --no-commit-id --no-renames --name-only -r --root "$sha"
fi
