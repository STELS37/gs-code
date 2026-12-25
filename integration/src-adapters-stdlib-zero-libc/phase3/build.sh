#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
COMP="$ROOT/scripts/gs-selfhost-compile.sh"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

for NAME in ts_type_scanner_gate cache_residency_utf16_gate; do
  SRC="$DIR/${NAME}.gs"
  "$COMP" "$SRC" "$TMP1/${NAME}.elf" --cli >/dev/null
  "$COMP" "$SRC" "$TMP2/${NAME}.elf" --cli >/dev/null

  H1="$(sha256sum "$TMP1/${NAME}.elf" | awk '{print $1}')"
  H2="$(sha256sum "$TMP2/${NAME}.elf" | awk '{print $1}')"
  if [[ "$H1" != "$H2" ]]; then
    echo "DET=false target=$NAME ($H1 != $H2)" >&2
    exit 1
  fi

  OUT="$DIR/${NAME}.elf"
  cp -f "$TMP1/${NAME}.elf" "$OUT"
  chmod 0755 "$OUT"

  INTERP_CNT="$(readelf -l "$OUT" | grep -c 'INTERP' || true)"
  DYN_CNT="$(readelf -l "$OUT" | grep -c 'DYNAMIC' || true)"
  NEEDED_CNT="$(readelf -d "$OUT" | grep -c '(NEEDED)' || true)"

  echo "TARGET=$NAME DET=true sha256=$H1 INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT size=$(stat -c%s "$OUT")"
  if [[ "$INTERP_CNT" != "0" || "$DYN_CNT" != "0" || "$NEEDED_CNT" != "0" ]]; then
    echo "FAIL: $NAME is not zero-libc static!" >&2
    exit 1
  fi
done

(
  cd "$DIR"
  sha256sum build.sh ts_type_scanner_gate.gs ts_type_scanner_gate.elf cache_residency_utf16_gate.gs cache_residency_utf16_gate.elf verify_gate.sh MANIFEST.md > SHA256SUMS
)
echo "BUILD_OK targets=2"
