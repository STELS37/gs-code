#!/bin/sh
# Pure-POSIX freshness check for evolution/std-semantic-index.tsv.
# Uses existing frozen tools/gs-std-dedup/gs_std_dedup.elf --emit-index (0 new .c files).
# Enforces LC_ALL=C glob ordering for byte-for-byte determinism across sh/bash/locales.
# Usage: scripts/check-std-semantic-index.sh [--write]
set -eu
export LC_ALL=C

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
DEDUP_ELF="$ROOT/tools/gs-std-dedup/gs_std_dedup.elf"
INDEX="$ROOT/evolution/std-semantic-index.tsv"

[ -x "$DEDUP_ELF" ] || { echo "STD_INDEX_CHECK=FAIL missing=$DEDUP_ELF" >&2; exit 2; }
[ -f "$INDEX" ] || [ "${1:-}" = "--write" ] || { echo "STD_INDEX_CHECK=FAIL missing=$INDEX" >&2; exit 2; }

emit_sorted() {
  (
    cd "$ROOT"
    set -- $(ls -1 std/*.gs | LC_ALL=C sort)
    "$DEDUP_ELF" "$@" --emit-index
  )
}

if [ "${1:-}" = "--write" ]; then
  emit_sorted > "$INDEX"
  ROWS=$(grep -cvE '^(#|$)' "$INDEX" || true)
  echo "STD_INDEX_WRITE=OK rows=$ROWS path=evolution/std-semantic-index.tsv"
  exit 0
fi

mkdir -p "$ROOT/.gs-cache"
TMP_IDX="$ROOT/.gs-cache/.std-idx-$$.tsv"
trap 'rm -f "$TMP_IDX"' EXIT HUP INT TERM

emit_sorted > "$TMP_IDX"

if ! cmp -s "$TMP_IDX" "$INDEX"; then
  OLD_ROWS=$(grep -cvE '^(#|$)' "$INDEX" || true)
  NEW_ROWS=$(grep -cvE '^(#|$)' "$TMP_IDX" || true)
  echo "STD_INDEX_CHECK=FAIL reason=stale_index current_rows=$OLD_ROWS expected_rows=$NEW_ROWS fix='sh scripts/check-std-semantic-index.sh --write'" >&2
  exit 1
fi

ROWS=$(grep -cvE '^(#|$)' "$INDEX" || true)
echo "STD_INDEX_CHECK=PASS rows=$ROWS"
