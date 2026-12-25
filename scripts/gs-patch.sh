#!/bin/sh
# Pure-POSIX atomic symbol-level patcher for monolithic .gs files
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Backed by tools/gs-symbol-store/gs-symbol-store.sh with transactional
# SHA-256 verification (--expect-sha256 / --expect-file-sha256).
# Optional workflow flags: --dedup, --dedup-strict, --rebuild <out.elf>
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
STORE="$SCRIPT_DIR/../tools/gs-symbol-store/gs-symbol-store.sh"

RUN_DEDUP=0
DEDUP_STRICT=0
REBUILD_OUT=""
REBUILD_FLAGS=""
TARGET_FILE=""
HAS_EXTRA=0
for _a in "$@"; do
  case "$_a" in
    --dedup|--dedup-strict|--rebuild) HAS_EXTRA=1 ;;
  esac
done
if [ "$HAS_EXTRA" -eq 0 ]; then
  exec "$STORE" patch "$@"
fi

# Strip wrapper-only flags and forward remaining args to gs-symbol-store.sh patch
set -- "$@" "__GS_PATCH_END__"
while [ "$1" != "__GS_PATCH_END__" ]; do
  case "$1" in
    --dedup) RUN_DEDUP=1; shift ;;
    --dedup-strict) RUN_DEDUP=1; DEDUP_STRICT=1; shift ;;
    --rebuild)
      REBUILD_OUT="${2:-}"
      [ -n "$REBUILD_OUT" ] || { echo "GS_PATCH=FAIL missing_rebuild_out" >&2; exit 2; }
      shift 2
      ;;
    --ordinal|--regions|--scalars|--bool-mask)
      REBUILD_FLAGS="$REBUILD_FLAGS $1 ${2:-}"
      shift 2
      ;;
    --scalar-result|--zero-owned|--no-isolate)
      REBUILD_FLAGS="$REBUILD_FLAGS $1"
      shift
      ;;
    *)
      case "$1" in
        -*) ;;
        *) [ -n "$TARGET_FILE" ] || TARGET_FILE="$1" ;;
      esac
      set -- "$@" "$1"
      shift
      ;;
  esac
done
shift # drop __GS_PATCH_END__

"$STORE" patch "$@"
if [ "$RUN_DEDUP" -eq 1 ] && [ -n "$TARGET_FILE" ]; then
  if [ "$DEDUP_STRICT" -eq 1 ]; then
    "$SCRIPT_DIR/gs-std-dedup-check.sh" "$TARGET_FILE" --strict
  else
    "$SCRIPT_DIR/gs-std-dedup-check.sh" "$TARGET_FILE"
  fi
fi
if [ -n "$REBUILD_OUT" ] && [ -n "$TARGET_FILE" ]; then
  # shellcheck disable=SC2086
  "$SCRIPT_DIR/gs-incremental-build.sh" "$TARGET_FILE" "$REBUILD_OUT" --resolve-imports $REBUILD_FLAGS
fi
