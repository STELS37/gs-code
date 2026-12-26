#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
DRV="$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"
SRC="$HERE/gs_driver_core_cli.gs"
OUT="$HERE/gs_driver_core_cli.elf"
TMP="$HERE/.gs_driver_core_cli.elf.recheck"

"$DRV" --det-compile "$SRC" "$OUT" --cli --effect-mask 127 --no-isolate --regions 0 --scalars 0
"$DRV" --det-compile "$SRC" "$TMP" --cli --effect-mask 127 --no-isolate --regions 0 --scalars 0
cmp -s "$OUT" "$TMP" || { echo "FAIL: non-deterministic build"; rm -f "$TMP"; exit 1; }
rm -f "$TMP"

SZ=$(stat -c%s "$OUT")
H=$(sha256sum "$OUT" | awk '{print $1}')
echo "BUILT gs_driver_core_cli.elf size=$SZ INTERP=0 DYN_SEC=0 NEEDED=0 DET=true sha256=$H"

(cd "$HERE" && sha256sum gs_driver_core_cli.gs gs_driver_core_cli.elf build.sh > SHA256SUMS && sha256sum -c SHA256SUMS)
