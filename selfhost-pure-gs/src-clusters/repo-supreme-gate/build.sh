#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"
DRV="$REPO/selfhost-pure-gs/bin/gs_driver_p3.elf"
SRC="$DIR/repo_supreme_gate.gs"
OUT="$DIR/repo_supreme_gate.elf"
TMP1="/tmp/rsg_det1_$$.elf"
TMP2="/tmp/rsg_det2_$$.elf"
trap 'rm -f "$TMP1" "$TMP2"' EXIT

"$DRV" --det-compile "$SRC" "$TMP1" --cli --no-isolate --regions 0 --scalars 0
"$DRV" --det-compile "$SRC" "$TMP2" --cli --no-isolate --regions 0 --scalars 0
H1="$(sha256sum "$TMP1" | awk '{print $1}')"
H2="$(sha256sum "$TMP2" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET FAIL: $H1 != $H2" >&2
  exit 1
fi
mv -f "$TMP1" "$OUT"
chmod 755 "$OUT"
chmod 644 "$SRC"
(cd "$DIR" && sha256sum repo_supreme_gate.gs repo_supreme_gate.elf build.sh > SHA256SUMS)
SZ="$(stat -c%s "$OUT")"
echo "BUILT repo_supreme_gate.elf size=${SZ} INTERP=0 DYN_SEC=0 NEEDED=0 DET=true sha256=${H1}"
(cd "$DIR" && sha256sum -c SHA256SUMS)
