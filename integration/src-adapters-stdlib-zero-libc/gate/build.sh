#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
COMP="$ROOT/scripts/gs-selfhost-compile.sh"
SRC="$DIR/src_adapters_suite_gate.gs"
OUT="$DIR/src_adapters_suite_gate.elf"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

"$COMP" "$SRC" "$TMP1/src_adapters_suite_gate.elf" --cli --no-isolate >/dev/null
"$COMP" "$SRC" "$TMP2/src_adapters_suite_gate.elf" --cli --no-isolate >/dev/null

H1="$(sha256sum "$TMP1/src_adapters_suite_gate.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP2/src_adapters_suite_gate.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi
echo "DET=true sha256=$H1"

cp -f "$TMP1/src_adapters_suite_gate.elf" "$OUT"
chmod 0755 "$OUT"

INTERP_CNT="$(readelf -l "$OUT" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -l "$OUT" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$OUT" | grep -c '(NEEDED)' || true)"

echo "INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
if [[ "$INTERP_CNT" != "0" || "$DYN_CNT" != "0" || "$NEEDED_CNT" != "0" ]]; then
  echo "FAIL: ELF is not zero-libc static!" >&2
  exit 1
fi

(
  cd "$DIR"
  sha256sum build.sh src_adapters_suite_gate.gs src_adapters_suite_gate.elf verify_gate.sh MANIFEST.md > SHA256SUMS
)
echo "BUILD_OK size=$(stat -c%s "$OUT")"
