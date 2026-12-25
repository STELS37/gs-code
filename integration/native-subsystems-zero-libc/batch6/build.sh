#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
SRC="$DIR/native_greenchat_analytics_gate.gs"
OUT="$DIR/native_greenchat_analytics_gate.elf"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP1/native_greenchat_analytics_gate.elf" --cli --regions 0 --scalars 1 --scalar-result
"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$TMP2/native_greenchat_analytics_gate.elf" --cli --regions 0 --scalars 1 --scalar-result

H1="$(sha256sum "$TMP1/native_greenchat_analytics_gate.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP2/native_greenchat_analytics_gate.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi
echo "DET=true sha256=$H1"

cp -f "$TMP1/native_greenchat_analytics_gate.elf" "$OUT"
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
  sha256sum build.sh native_greenchat_analytics_gate.gs native_greenchat_analytics_gate.elf verify_parity.sh MANIFEST.md > SHA256SUMS
)
echo "BUILD_OK size=$(stat -c%s "$OUT")"
