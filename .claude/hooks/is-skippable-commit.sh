#!/usr/bin/env bash
# Exit 0 when the commit needs no documentation and no review:
#   - it carries the Docs-Sync trailer (the documentation agent's own output —
#     reacting to it would loop forever), or
#   - it changes only documentation: files under docs/ or plans/, and markdown files.
# Exit 1 when the commit should be processed; exit 2 on error.
# This is the single check shared by the hooks and every skill in the push chain.
set -euo pipefail
error_exit_code=2
sha=$(git rev-parse --verify --quiet "${1:-HEAD}^{commit}") || {
  echo "is-skippable-commit: no such commit: ${1:-HEAD}" >&2
  exit "$error_exit_code"
}

# The trailer makes any commit skippable, whatever it changes, code included. That
# is why the trailer is never added by hand (AGENTS.md, rule 12): only the
# documentation commit the push chain writes may carry it.
if git log -1 --format='%(trailers:key=Docs-Sync,valueonly)' "$sha" | grep -q .; then
  exit 0
fi

documentation_paths='^(docs/|plans/)|\.md$'
changed_files=$("$(dirname "$0")/changed-files.sh" "$sha")
# grep exits 1 when no line is left, which is an answer; any other failure is an error,
# and must not read as "only documentation".
grep_found_nothing=1
non_documentation_files=$(grep -v -E "$documentation_paths" <<<"$changed_files") \
  || [ $? -eq "$grep_found_nothing" ] \
  || { echo "is-skippable-commit: could not search the changed files" >&2; exit "$error_exit_code"; }
[ -z "$non_documentation_files" ]
