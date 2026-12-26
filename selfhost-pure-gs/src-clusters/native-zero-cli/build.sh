#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail
cd "$(dirname "$0")"

DRV="$_GS_REPO_ROOT/selfhost-pure-gs/src-clusters/driver-compile-main/gs_driver_compile_main.elf"
OUT="gs_native_zero_cli.elf"
RELINK="gs_native_zero_cli.elf.relink"

"$DRV" --det-compile gs_native_zero_cli.gs "$OUT" --cli --sys-fs-dir --effect-mask 248 --no-isolate --regions 0 --scalars 0
"$DRV" --det-compile gs_native_zero_cli.gs "$RELINK" --cli --sys-fs-dir --effect-mask 248 --no-isolate --regions 0 --scalars 0
cmp -s "$OUT" "$RELINK"
rm -f "$RELINK"
chmod +x "$OUT"

interp=$(readelf -lW "$OUT" | grep -c "INTERP" || true)
dyn=$(readelf -lW "$OUT" | grep -c "DYNAMIC" || true)
needed=$(readelf -dW "$OUT" 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s "$OUT")
sha=$(sha256sum "$OUT" | awk '{print $1}')
echo "BUILT $OUT size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum MANIFEST.md entry.s gs_native_zero_cli.gs build.sh gs_native_zero_cli.elf gs_native_zero_cli_pure.gs gs_native_zero_cli_pure.elf > SHA256SUMS
sha256sum -c SHA256SUMS
