#!/bin/sh
# Pure-POSIX zero-libc CLI builder for datetime via scripts/gs build + import std/datetime
# Companion to legacy ESM library scripts/build-native-datetime.mjs (retained for JS tests).
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/.." && pwd)"
GS="$ROOT/scripts/gs"
STD_SRC="$ROOT/std/datetime.gs"
ENTRY_SRC="$ROOT/examples/native-deadline.gs"

if [ "${1:-}" = "--list-deps" ]; then
  exec "$GS" build --list-deps "$STD_SRC"
fi

if [ "${1:-}" = "--check" ]; then
  _deps="$("$GS" build --list-deps "$STD_SRC")"
  [ -n "$_deps" ] || { echo "BUILD_NATIVE_DATETIME=FAIL (no std deps)" >&2; exit 1; }
  [ -f "$ENTRY_SRC" ] || { echo "BUILD_NATIVE_DATETIME=FAIL (missing $ENTRY_SRC)" >&2; exit 1; }
  echo "BUILD_NATIVE_DATETIME=OK (std=std/datetime.gs entry=examples/native-deadline.gs zero_node=1)"
  exit 0
fi

OUT_DIR="${1:-}"
[ -n "$OUT_DIR" ] || { echo "Usage: $0 <output-directory> | --check | --list-deps" >&2; exit 2; }
mkdir -p "$OUT_DIR"
_elf="$OUT_DIR/gs-datetime.elf"
"$GS" build "$ENTRY_SRC" "$_elf"
if readelf -l "$_elf" | grep -qE 'INTERP|DYNAMIC'; then
  echo "BUILD_NATIVE_DATETIME=FAIL (not zero-libc: $_elf)" >&2
  exit 1
fi
sha256sum "$_elf" > "$OUT_DIR/SHA256SUMS"
echo "BUILD_NATIVE_DATETIME=OK (elf=$_elf zero_libc=1)"
