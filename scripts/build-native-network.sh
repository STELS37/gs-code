#!/bin/sh
# Pure-POSIX zero-libc CLI builder for network via scripts/gs build + import std/...
# Companion to legacy ESM library scripts/build-native-network.mjs (retained for JS tests).
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/.." && pwd)"
GS="$ROOT/scripts/gs"
STD_SRC="$ROOT/std/net-address.gs"
ENTRY_SRC="$ROOT/examples/native-dns.gs"

if [ "${1:-}" = "--list-deps" ]; then
  exec "$GS" build --list-deps "$STD_SRC"
fi

if [ "${1:-}" = "--check" ]; then
  _deps="$("$GS" build --list-deps "$STD_SRC")"
  [ -n "$_deps" ] || { echo "BUILD_NATIVE_NETWORK=FAIL (no std deps)" >&2; exit 1; }
  [ -f "$ENTRY_SRC" ] || { echo "BUILD_NATIVE_NETWORK=FAIL (missing $ENTRY_SRC)" >&2; exit 1; }
  echo "BUILD_NATIVE_NETWORK=OK (std=std/net-address.gs entry=examples/native-dns.gs zero_node=1)"
  exit 0
fi

OUT_DIR="${1:-}"
[ -n "$OUT_DIR" ] || { echo "Usage: $0 <output-directory> | --check | --list-deps" >&2; exit 2; }
mkdir -p "$OUT_DIR"
_elf="$OUT_DIR/gs-network.elf"
"$GS" build "$ENTRY_SRC" "$_elf"
if readelf -l "$_elf" | grep -qE 'INTERP|DYNAMIC'; then
  echo "BUILD_NATIVE_NETWORK=FAIL (not zero-libc: $_elf)" >&2
  exit 1
fi
sha256sum "$_elf" > "$OUT_DIR/SHA256SUMS"
echo "BUILD_NATIVE_NETWORK=OK (elf=$_elf zero_libc=1)"
