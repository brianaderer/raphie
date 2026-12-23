#!/usr/bin/env bash
# Run when an agent session starts. The gate that holds a push back is git's own
# pre-push hook, .githooks/pre-push. Git runs it only in a clone where the hooks
# folder has been set, and only when the file is there and can be run. This says
# which of those is wrong, and says nothing when the gate works.
# Always exits 0: a notice must never stop a session from starting.
set -uo pipefail

readonly hooks_folder=".githooks"
readonly hook="$hooks_folder/pre-push"

hooks_folder_is_set() {
  [ "$(git config --get core.hooksPath 2>/dev/null)" = "$hooks_folder" ]
}

hook_file_in_this_checkout() {
  echo "$(git rev-parse --show-toplevel 2>/dev/null)/$hook"
}

say_no_push_is_checked() {
  echo "The check that holds a push back (AGENTS.md, rule 12) is not working in this clone: $1"
  echo "A push here would not be checked. $2"
  echo "Tell the owner before pushing anything."
}

if ! hooks_folder_is_set; then
  say_no_push_is_checked "it has not been turned on." \
    "Only the owner turns it on, once per clone, with: git config core.hooksPath $hooks_folder"
elif [ ! -e "$(hook_file_in_this_checkout)" ]; then
  say_no_push_is_checked "$hook is missing from this checkout." \
    "A branch started before the hook was added does not have it."
elif [ ! -x "$(hook_file_in_this_checkout)" ]; then
  say_no_push_is_checked "git will not run $hook because it is not executable." \
    "Fix it with: chmod +x $hook"
fi
exit 0
