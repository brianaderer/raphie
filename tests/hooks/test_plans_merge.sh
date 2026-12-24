#!/usr/bin/env bash
# Two branches that each add a line at the same place in a plate or in the decision log merge
# with both lines kept, by the repository's .gitattributes. Source files still conflict.
# Run: tests/hooks/test_plans_merge.sh
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
failures=0

expect() {
  local what="$1"; shift
  if "$@"; then echo "ok: $what"; else echo "FAILED: $what"; failures=$((failures + 1)); fi
}

new_repo_with_the_projects_attributes() {
  local repo
  repo=$(mktemp -d)
  git -C "$repo" init -q -b main
  git -C "$repo" config user.email test@example.com
  git -C "$repo" config user.name Test
  [ -f "$ROOT/.gitattributes" ] && cp "$ROOT/.gitattributes" "$repo/.gitattributes"
  mkdir -p "$repo/plans" "$repo/src"
  printf '| ID | Decision |\n|---|---|\n| — | the first decision |\n' > "$repo/plans/90-open-questions.md"
  printf 'const first = 1;\n' > "$repo/src/settings.ts"
  git -C "$repo" add -A
  git -C "$repo" commit -q -m base
  echo "$repo"
}

# Each branch puts its own line directly under the second line of the file, as every session does.
commit_a_line_under_the_heading() {
  local repo="$1" branch="$2" file="$3" line="$4"
  git -C "$repo" checkout -q -b "$branch" main
  awk -v line="$line" 'NR==2{print; print line; next} {print}' "$repo/$file" > "$repo/$file.tmp"
  mv "$repo/$file.tmp" "$repo/$file"
  git -C "$repo" commit -q -am "$branch"
}

merge_both_branches() {
  local repo="$1"
  git -C "$repo" checkout -q main
  git -C "$repo" merge -q --no-edit one >/dev/null 2>&1 && git -C "$repo" merge -q --no-edit two >/dev/null 2>&1
}

test_two_rows_added_to_the_decision_log_are_both_kept() {
  local repo file=plans/90-open-questions.md
  repo=$(new_repo_with_the_projects_attributes)
  commit_a_line_under_the_heading "$repo" one "$file" "| — | the decision of branch one |"
  commit_a_line_under_the_heading "$repo" two "$file" "| — | the decision of branch two |"
  expect "the two branches merge without a conflict" merge_both_branches "$repo"
  expect "the row of branch one is kept" grep -q "decision of branch one" "$repo/$file"
  expect "the row of branch two is kept" grep -q "decision of branch two" "$repo/$file"
  expect "no conflict marker is left in the file" not_marked "$repo/$file"
  rm -rf "$repo"
}

test_two_lines_added_to_a_source_file_still_conflict() {
  local repo file=src/settings.ts
  repo=$(new_repo_with_the_projects_attributes)
  printf 'const first = 1;\nconst second = 2;\n' > "$repo/$file"
  git -C "$repo" commit -q -am "two lines"
  commit_a_line_under_the_heading "$repo" one "$file" "const one = 1;"
  commit_a_line_under_the_heading "$repo" two "$file" "const two = 2;"
  expect "the two branches do not merge by themselves" refuses_to_merge "$repo"
  rm -rf "$repo"
}

not_marked() { ! grep -q '^<<<<<<<\|^>>>>>>>' "$1"; }
refuses_to_merge() { ! merge_both_branches "$1"; }

for test_function in $(declare -F | awk '{print $3}' | grep '^test_'); do
  "$test_function"
done

if [ "$failures" -gt 0 ]; then
  echo "$failures test(s) failed"; exit 1
fi
echo "all tests passed"
