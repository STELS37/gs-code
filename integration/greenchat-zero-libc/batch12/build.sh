#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
SRC="$DIR/gs_greenchat_crypto_stream.gs"
OUT="$DIR/gs_greenchat_crypto_stream.elf"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP/a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP/b.elf" --cli --regions 0 --scalars 1 --scalar-result

H1="$(sha256sum "$TMP/a.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP/b.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi
echo "DET=true"
mv "$TMP/a.elf" "$OUT"
chmod 0755 "$OUT"
rm -rf "$DIR/.gs-cache"
echo "=== ELF AUDIT ==="
readelf -l "$OUT" | grep -c INTERP || true
readelf -S "$OUT" | grep -c DYNAMIC || true
readelf -d "$OUT" | grep -c NEEDED || true
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH='' "$OUT" --selftest
(
  cd "$DIR"
  sha256sum build.sh gs_greenchat_crypto_stream.gs gs_greenchat_crypto_stream.elf > SHA256SUMS
)
