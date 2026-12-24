#!/usr/bin/env bash
# Runs every test of the agent tooling and fails if any of them fails.
# Run: tests/run-all.sh
set -uo pipefail

cd "$(dirname "$0")/.."
failed_suites=0

run_suite() {
  echo "== $*"
  "$@" || failed_suites=$((failed_suites + 1))
}

run_suite tests/hooks/test_push_checks.sh
run_suite tests/hooks/test_plans_merge.sh
run_suite python3 tests/hooks/test_reply_check.py
run_suite python3 tests/skills/test_digest.py

if [ "$failed_suites" -gt 0 ]; then
  echo "$failed_suites test suite(s) failed"; exit 1
fi
echo "every test suite passed"
