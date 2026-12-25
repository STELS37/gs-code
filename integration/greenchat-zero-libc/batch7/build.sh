#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
NAME="gs_greenchat_external_market_exposure_policy"
SRC="$DIR/$NAME.gs"
OUT="$DIR/$NAME.elf"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

sh "$ROOT/scripts/gs-build.sh" "$SRC" "$TMP1/$NAME.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result
sh "$ROOT/scripts/gs-build.sh" "$SRC" "$TMP2/$NAME.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result

H1="$(sha256sum "$TMP1/$NAME.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP2/$NAME.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false H1=$H1 H2=$H2" >&2
  exit 1
fi
cp -f "$TMP1/$NAME.elf" "$OUT"
chmod 755 "$OUT"
echo "DET=true SHA256=$H1"

INTERP_CNT="$(readelf -l "$OUT" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -l "$OUT" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$OUT" | grep -c '(NEEDED)' || true)"
echo "INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
if [[ "$INTERP_CNT" != "0" || "$DYN_CNT" != "0" || "$NEEDED_CNT" != "0" ]]; then
  echo "FAIL: ELF is not zero-libc static!" >&2
  exit 1
fi

(cd "$DIR" && sha256sum build.sh "$NAME.gs" "$NAME.elf" > SHA256SUMS)
