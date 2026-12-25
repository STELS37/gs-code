#!/bin/sh
# Pure-GS zero-libc deterministic build for native_source_context_example_gate.elf
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
SRC="$DIR/native_source_context_example_gate.gs"
OUT="$DIR/native_source_context_example_gate.elf"
TMP1="$(mktemp)"
TMP2="$(mktemp)"
trap 'rm -f "$TMP1" "$TMP2"' EXIT
"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP1" --ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0
"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP2" --ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0
S1="$(sha256sum "$TMP1" | awk '{print $1}')"
S2="$(sha256sum "$TMP2" | awk '{print $1}')"
[ "$S1" = "$S2" ] || { echo "NON_DETERMINISTIC: $S1 != $S2" >&2; exit 1; }
mv "$TMP1" "$OUT"
chmod 0755 "$OUT"
echo "OK $OUT SHA256=$S1"
