#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"
SRC="$DIR/gs_greenchat_solvency_merkle_sum.gs"
OUT="$DIR/gs_greenchat_solvency_merkle_sum.elf"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

"$REPO/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP/a.elf" --cli --no-isolate
"$REPO/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP/b.elf" --cli --no-isolate
H1="$(sha256sum "$TMP/a.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP/b.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi
echo "DET=true"
mv "$TMP/a.elf" "$OUT"
chmod 0755 "$OUT"
ls -la "$OUT"
echo "=== ELF AUDIT ==="
readelf -l "$OUT" | grep -c INTERP || true
readelf -S "$OUT" | grep -c DYNAMIC || true
readelf -d "$OUT" | grep -c NEEDED || true
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH='' "$OUT" --selftest
