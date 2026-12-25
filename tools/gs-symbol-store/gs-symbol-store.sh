#!/bin/sh
# Pure-POSIX thin launcher for the zero-libc GS Symbol Store (Shift #3)
# All indexing, SHA-256, dependency graph, cross-file invalidation, and
# transactional patching execute inside gs_symbol_store_core.elf (0 libc).
# Fast path: zero subshell forks, zero external commands, fail-closed checks.
set -eu

case "$0" in
  */*) TOOL_DIR="${0%/*}" ;;
  *)   TOOL_DIR="." ;;
esac
[ -n "$TOOL_DIR" ] || TOOL_DIR="/"

CORE_ELF="$TOOL_DIR/gs_symbol_store_core.elf"
KERNEL_ELF="$TOOL_DIR/gs_symbol_store_kernel.elf"

[ -x "$CORE_ELF" ] || { echo "GS_SYMBOL_STORE=FAIL (missing executable $CORE_ELF)" >&2; exit 1; }
[ -x "$KERNEL_ELF" ] || { echo "GS_SYMBOL_STORE=FAIL (missing executable $KERNEL_ELF)" >&2; exit 1; }

# Fast path: no --index flag -> zero arg rewriting, direct exec.
case " $* " in
  *" --index "*|*" --index="*) ;;
  *) exec "$CORE_ELF" --kernel "$KERNEL_ELF" "$@" ;;
esac

# Fail-closed validation for explicit --index <path> (missing, empty, or stale).
SUB="${1:-}"
SRC="${2:-}"
IDX=""
EXPECT_IDX=0
for _arg in "$@"; do
  if [ "$EXPECT_IDX" -eq 1 ]; then
    IDX="$_arg"
    EXPECT_IDX=0
    continue
  fi
  case "$_arg" in
    --index) EXPECT_IDX=1 ;;
    --index=*) IDX="${_arg#--index=}" ;;
  esac
done

[ "$EXPECT_IDX" -eq 0 ] || { echo "GS_SYMBOL_STORE=FAIL (missing path after --index)" >&2; exit 1; }
[ -n "$IDX" ] || { echo "GS_SYMBOL_STORE=FAIL (empty --index path)" >&2; exit 1; }

case "$SUB" in
  query|deps|graph|invalidate|patch)
    [ -f "$IDX" ] || { echo "GS_SYMBOL_STORE=FAIL (missing index $IDX)" >&2; exit 1; }
    [ -s "$IDX" ] || { echo "GS_SYMBOL_STORE=FAIL (empty index $IDX)" >&2; exit 1; }
    if [ -n "$SRC" ] && [ -f "$SRC" ] && [ "$SRC" -nt "$IDX" ]; then
      echo "GS_SYMBOL_STORE=FAIL (stale index $IDX older than $SRC)" >&2
      exit 1
    fi
    ;;
esac

# Strip --index <path> before exec so gs_symbol_store_core.elf output stays bit-exact.
SKIP_NEXT=0
COUNT="$#"
I=0
while [ "$I" -lt "$COUNT" ]; do
  _a="$1"
  shift
  I=$((I + 1))
  if [ "$SKIP_NEXT" -eq 1 ]; then
    SKIP_NEXT=0
    continue
  fi
  case "$_a" in
    --index) SKIP_NEXT=1; continue ;;
    --index=*) continue ;;
  esac
  set -- "$@" "$_a"
done

exec "$CORE_ELF" --kernel "$KERNEL_ELF" "$@"
