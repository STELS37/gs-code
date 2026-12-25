#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
SRC="$DIR/gs_gc_batch_runner.gs"
OUT="$DIR/gs_gc_batch_runner.elf"
TMP_BUILD="$(mktemp -d /tmp/gs-gc-runner-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

"$REPO/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP_BUILD/gs_gc_batch_runner.1.elf" --cli --no-isolate
"$REPO/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP_BUILD/gs_gc_batch_runner.2.elf" --cli --no-isolate

H1="$(sha256sum "$TMP_BUILD/gs_gc_batch_runner.1.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP_BUILD/gs_gc_batch_runner.2.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
    echo "DET=false gs_gc_batch_runner $H1 != $H2" >&2
    exit 1
fi
mv "$TMP_BUILD/gs_gc_batch_runner.1.elf" "$OUT"
chmod 755 "$OUT"
SZ="$(stat -c%s "$OUT")"
INTERP="$(readelf -lW "$OUT" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -SW "$OUT" | grep -c '\.dynamic' || true)"
NEEDED="$(readelf -dW "$OUT" 2>/dev/null | grep -c 'NEEDED' || true)"
if [[ "$INTERP" != "0" || "$DYN_SEC" != "0" || "$NEEDED" != "0" ]]; then
    echo "ELF_CHECK_FAIL INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED" >&2
    exit 1
fi
echo "DET=true gs_gc_batch_runner.elf size=$SZ sha256=$H1 INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
