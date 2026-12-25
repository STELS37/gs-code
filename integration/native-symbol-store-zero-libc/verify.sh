#!/bin/sh
# Builds and verifies the minimal zero-libc symbol-store index kernel (0 Node, 0 libc).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
BIN_DIR="$ROOT/selfhost-pure-gs/bin"
OUT="${TMPDIR:-/tmp}/gs-symbol-store-$$.elf"
trap 'rm -f "$OUT"' EXIT

"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/symbol_store.gs" "$OUT" --ordinal -1 --regions 0 --scalars 2 --scalar-result
if readelf -l "$OUT" | grep -qE 'INTERP|DYNAMIC'; then
  echo "SYMBOL_STORE_ZERO_LIBC=FAIL (not static zero-libc)" >&2
  exit 1
fi
R1=$("$BIN_DIR/gs_pack_le.elf" u64 64 42 | "$BIN_DIR/gs_env_exec.elf" "$OUT" | "$BIN_DIR/gs_od_read.elf" i64)
R1="${R1%% *}"
R2=$("$BIN_DIR/gs_pack_le.elf" u64 64 42 | "$BIN_DIR/gs_env_exec.elf" "$OUT" | "$BIN_DIR/gs_od_read.elf" i64)
R2="${R2%% *}"
[ -n "$R1" ] && [ "$R1" = "$R2" ] && [ "$R1" -gt 0 ] || { echo "SYMBOL_STORE_ZERO_LIBC=FAIL (r1=$R1 r2=$R2)" >&2; exit 1; }
SIZE=$("$BIN_DIR/gs_core_util.elf" size "$OUT")
echo "SYMBOL_STORE_ZERO_LIBC=PASS (elf_bytes=$SIZE checksum=$R1 zero_libc=1 det=true)"
