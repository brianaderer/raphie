#!/usr/bin/env bash
# Record that the push chain has finished on a commit and everything before it.
# Called once, by /push-chain, as its last step. Never run it by hand: it is what
# lets a push through (AGENTS.md, rule 12).
# The record is a local ref, refs/chain/reviewed/<sha>, which git never pushes.
set -euo pipefail
sha=$(git rev-parse --verify --quiet "${1:-HEAD}^{commit}") || {
  echo "mark-reviewed: no such commit: ${1:-HEAD}" >&2
  exit 2
}
git update-ref "refs/chain/reviewed/$sha" "$sha"
git rev-parse --short "$sha"
