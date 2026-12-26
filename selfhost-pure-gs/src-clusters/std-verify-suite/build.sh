#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail
ROOT="$_GS_REPO_ROOT"
D="$ROOT/selfhost-pure-gs/src-clusters/std-verify-suite"
DRV="$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"

name="verify_stdlib_suite_pure_gs"
src="$D/$name.gs"
out="$D/$name.elf"
tmp="/tmp/$name.det2.elf"
(cd "$ROOT" && "$DRV" --det-compile "$src" "$out" --cli --no-isolate --regions 0 --scalars 0)
(cd "$ROOT" && "$DRV" --det-compile "$src" "$tmp" --cli --no-isolate --regions 0 --scalars 0)
h1=$(sha256sum "$out" | awk '{print $1}')
h2=$(sha256sum "$tmp" | awk '{print $1}')
rm -f "$tmp"
if [ "$h1" != "$h2" ]; then
  echo "DET_FAIL $name $h1 != $h2" >&2
  exit 1
fi
chmod 755 "$out"
sz=$(stat -c%s "$out")
interp=$(readelf -l "$out" | grep -c INTERP || true)
dyn=$(readelf -d "$out" | grep -c "Dynamic section" || true)
needed=$(readelf -d "$out" | grep -c NEEDED || true)
echo "BUILT $name.elf size= INTERP= DYN_SEC= NEEDED= DET=true sha256="
(cd "$D" && sha256sum verify_stdlib_suite_pure_gs.gs verify_stdlib_suite_pure_gs.elf build.sh > SHA256SUMS)
(cd "$D" && sha256sum -c SHA256SUMS)
echo "std-verify-suite build.sh: OK"
