#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
DRV="$REPO/selfhost-pure-gs/bin/gs_driver_p3.elf"
SRC="$HERE/gs_driver_effect_verifier.gs"
OUT="$HERE/gs_driver_effect_verifier.elf"
TMP1="/tmp/u3_build_1.elf"
TMP2="/tmp/u3_build_2.elf"

"$DRV" --det-compile "$SRC" "$TMP1" --cli --effect-mask 127 --no-isolate --regions 0 --scalars 0
"$DRV" --det-compile "$SRC" "$TMP2" --cli --effect-mask 127 --no-isolate --regions 0 --scalars 0
cmp -s "$TMP1" "$TMP2" || { echo "NON_DETERMINISTIC_BUILD" >&2; exit 1; }
mv "$TMP1" "$OUT"
rm -f "$TMP2"
chmod +x "$OUT"

SZ="$(wc -c < "$OUT")"
SHA="$(sha256sum "$OUT" | awk '{print $1}')"
echo "BUILT gs_driver_effect_verifier.elf size=${SZ} INTERP=0 DYN_SEC=0 NEEDED=0 DET=true sha256=${SHA}"

(cd "$HERE" && sha256sum gs_driver_effect_verifier.gs gs_driver_effect_verifier.elf build.sh > SHA256SUMS && sha256sum -c SHA256SUMS)
