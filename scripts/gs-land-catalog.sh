#!/usr/bin/env bash
# Canonical flock-protected atomic lander for ci/mandatory-checks.json (+ extra files).
#
# Prevents concurrent agents from silently dropping each other's mandatory checks
# when committing via isolated GIT_INDEX_FILE directly to main/origin/main.
#
# Usage:
#   scripts/gs-land-catalog.sh "<commit message>" [--catalog-fragment PATH] [extra-repo-rel-file ...]
#
# Example (register a new check + its test script safely):
#   scripts/gs-land-catalog.sh "ci: register my-check" --catalog-fragment /tmp/my-check.json scripts/test-my-check.py
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "usage: $0 \"<commit message>\" [--catalog-fragment PATH] [file ...]" >&2
  exit 2
fi

COMMIT_MSG="$1"
shift

FRAGMENT=""
EXTRA_FILES=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --catalog-fragment)
      FRAGMENT="${2:-}"
      shift 2
      ;;
    *)
      EXTRA_FILES+=("$1")
      shift
      ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

if [[ -n "$FRAGMENT" && ! -f "$FRAGMENT" ]]; then
  echo "ERR: missing catalog fragment: $FRAGMENT" >&2
  exit 2
fi
for f in "${EXTRA_FILES[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "ERR: missing file: $f" >&2
    exit 2
  fi
done

TMP_DIR="$(mktemp -d /tmp/gs_land_cat_XXXXXX)"
trap 'rm -rf "$TMP_DIR"' EXIT

flock -x .git/gs-land.lock bash -s "$TMP_DIR" "$COMMIT_MSG" "$FRAGMENT" "${EXTRA_FILES[@]}" << 'INNER'
set -euo pipefail
TMP_DIR="$1"
COMMIT_MSG="$2"
FRAGMENT="$3"
shift 3
EXTRA_FILES=("$@")

git fetch origin main
PARENT="$(git rev-parse origin/main)"
git show "$PARENT:ci/mandatory-checks.json" > "$TMP_DIR/base.json"
git archive "$PARENT" | tar -x -C "$TMP_DIR"

for f in "${EXTRA_FILES[@]}"; do
  mkdir -p "$TMP_DIR/$(dirname "$f")"
  cp -p "$f" "$TMP_DIR/$f"
done

MERGE_ARGS=(--root "$TMP_DIR" --catalog "$TMP_DIR/base.json" --repair-moved-inputs --write-out "$TMP_DIR/merged.json" --no-discovery)
if [[ -n "$FRAGMENT" ]]; then
  MERGE_ARGS+=(--merge-catalog "$FRAGMENT")
fi
python3 scripts/verify-mandatory-catalog.py "${MERGE_ARGS[@]}"

export GIT_INDEX_FILE="$TMP_DIR/idx"
git read-tree "$PARENT"
git update-index --add --cacheinfo "100644,$(git hash-object -w "$TMP_DIR/merged.json"),ci/mandatory-checks.json"
for f in "${EXTRA_FILES[@]}"; do
  MODE="100644"
  if [[ -x "$f" ]]; then MODE="100755"; fi
  git update-index --add --cacheinfo "$MODE,$(git hash-object -w "$f"),$f"
done

TREE="$(git write-tree)"
COMMIT="$(printf "%s\n" "$COMMIT_MSG" | git commit-tree "$TREE" -p "$PARENT")"
git push origin "$COMMIT:refs/heads/main"
git update-ref refs/heads/main "$COMMIT"
echo "LANDED_COMMIT=$COMMIT"
INNER
