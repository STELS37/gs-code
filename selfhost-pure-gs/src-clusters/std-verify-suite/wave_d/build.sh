#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../../.." && pwd)"
set -euo pipefail
ROOT="$_GS_REPO_ROOT"
D="$ROOT/selfhost-pure-gs/src-clusters/std-verify-suite/wave_d"
DRV="$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"

build_one() {
  local name="$1"
  local src="$D/$name.gs"
  local out="$D/$name.elf"
  local tmp="/tmp/$name.det2.elf"
  (cd "$ROOT" && "$DRV" --det-compile "$src" "$out" --cli --no-isolate --regions 0 --scalars 0)
  (cd "$ROOT" && "$DRV" --det-compile "$src" "$tmp" --cli --no-isolate --regions 0 --scalars 0)
  local h1 h2 sz interp dyn needed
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
}

build_one verify_stdlib_wave_d1
build_one verify_stdlib_wave_d2
build_one verify_stdlib_wave_d3
build_one verify_stdlib_wave_d4
build_one verify_stdlib_wave_d5
build_one verify_stdlib_wave_d

(cd "$D" && sha256sum verify_stdlib_wave_d1.gs verify_stdlib_wave_d1.elf verify_stdlib_wave_d2.gs verify_stdlib_wave_d2.elf verify_stdlib_wave_d3.gs verify_stdlib_wave_d3.elf verify_stdlib_wave_d4.gs verify_stdlib_wave_d4.elf verify_stdlib_wave_d5.gs verify_stdlib_wave_d5.elf verify_stdlib_wave_d.gs verify_stdlib_wave_d.elf build.sh > SHA256SUMS)
(cd "$D" && sha256sum -c SHA256SUMS)
echo "wave_d build.sh: OK"
