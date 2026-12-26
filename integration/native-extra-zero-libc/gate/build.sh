#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$DIR/../../.." && pwd)"
SRC="$DIR/native_extra_suite_gate.gs"
OUT="$DIR/native_extra_suite_gate.elf"
TMP_BUILD="$(mktemp -d /tmp/gs-extra-gate-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$OUT" --cli --no-isolate
chmod 755 "$OUT"

"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP_BUILD/out2.elf" --cli --no-isolate
H1="$(sha256sum "$OUT" | awk '{print $1}')"
H2="$(sha256sum "$TMP_BUILD/out2.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
    echo "DET=false $H1 != $H2" >&2
    exit 1
fi
echo "DET=true $H1"

INTERP="$(readelf -lW "$OUT" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -SW "$OUT" | grep -c '\.dynamic' || true)"
NEEDED="$(readelf -dW "$OUT" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [[ "$INTERP" != "0" || "$DYN_SEC" != "0" || "$NEEDED" != "0" ]]; then
    exit 1
fi

(cd "$DIR" && sha256sum native_extra_suite_gate.gs build.sh native_extra_suite_gate.elf > SHA256SUMS)
ls -la "$OUT"
