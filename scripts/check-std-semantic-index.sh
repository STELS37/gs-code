#!/bin/sh
# Pure-POSIX wrapper -> pure-GS zero-libc ELF64 freshness check for evolution/std-semantic-index.tsv.
# Uses tools/gs-std-dedup/gs_std_dedup.elf --emit-index and scripts/pure-gs/gs_std_index_verify.elf
# (0 new .c, 0 grep, 0 cmp, 0 awk, 0 python, 0 node).
# Usage: scripts/check-std-semantic-index.sh [--write]
set -eu
export LC_ALL=C

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
DEDUP_ELF="$ROOT/tools/gs-std-dedup/gs_std_dedup.elf"
VERIFY_ELF="$SCRIPT_DIR/pure-gs/gs_std_index_verify.elf"
INDEX="$ROOT/evolution/std-semantic-index.tsv"

[ -x "$DEDUP_ELF" ] || { echo "STD_INDEX_CHECK=FAIL missing=$DEDUP_ELF" >&2; exit 2; }
[ -x "$VERIFY_ELF" ] || { echo "STD_INDEX_CHECK=FAIL missing=$VERIFY_ELF" >&2; exit 2; }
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
  ROWS=$("$VERIFY_ELF" --count "$INDEX")
  echo "STD_INDEX_WRITE=OK rows=$ROWS path=evolution/std-semantic-index.tsv"
  exit 0
fi

mkdir -p "$ROOT/.gs-cache"
TMP_IDX="$ROOT/.gs-cache/.std-idx-$$.tsv"
trap 'rm -f "$TMP_IDX"' EXIT HUP INT TERM

emit_sorted > "$TMP_IDX"
exec "$VERIFY_ELF" "$TMP_IDX" "$INDEX"
