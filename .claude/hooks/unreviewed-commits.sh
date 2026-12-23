#!/usr/bin/env bash
# Print the commits that still need the push chain, oldest first, one per line:
# those named by the arguments that are not reachable from a reviewed commit
# (refs/chain/reviewed/*, written by mark-reviewed.sh) and that change more than
# documentation.
#
#   unreviewed-commits.sh <from>..<to>            a range
#   unreviewed-commits.sh <tip> --not --remotes   everything on <tip> no remote has
#
# Arguments go to `git rev-list` as given. Prints nothing when the push may go.
# Exit 2 on error, so a caller never mistakes an error for "nothing to review".
set -euo pipefail
hooks_dir=$(dirname "$0")
error_exit_code=2

[ $# -ge 1 ] || { echo "usage: unreviewed-commits.sh <rev-list arguments>" >&2; exit "$error_exit_code"; }

reviewed_exclusions() {
  git for-each-ref --format='^%(objectname)' refs/chain/reviewed
}

needs_the_chain() {
  local sha=$1 status=0
  "$hooks_dir/is-skippable-commit.sh" "$sha" || status=$?
  case "$status" in
    0) return 1 ;;
    1) return 0 ;;
    *) exit "$error_exit_code" ;;
  esac
}

# The exclusions come first: after a caller's --not, a ^commit would mean the opposite.
# Git's own message for a failure is left to reach the caller, above ours.
if ! candidates=$(git rev-list --reverse $(reviewed_exclusions) "$@"); then
  echo "unreviewed-commits: git could not list: $*" >&2
  exit "$error_exit_code"
fi

for sha in $candidates; do
  if needs_the_chain "$sha"; then git rev-parse --short "$sha"; fi
done
