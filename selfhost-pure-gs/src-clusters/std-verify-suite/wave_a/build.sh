#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../../../.." && pwd)"
DRV="$REPO/selfhost-pure-gs/bin/gs_driver_p3.elf"

build_one() {
  local name="$1"
  local src="$DIR/${name}.gs"
  local out="$DIR/${name}.elf"
  local t1="/tmp/${name}_det1_$$.elf"
  local t2="/tmp/${name}_det2_$$.elf"
  (cd "$REPO" && "$DRV" --det-compile "$src" "$t1" --cli --no-isolate --regions 0 --scalars 0)
  (cd "$REPO" && "$DRV" --det-compile "$src" "$t2" --cli --no-isolate --regions 0 --scalars 0)
  local h1 h2 sz
  h1="$(sha256sum "$t1" | awk '{print $1}')"
  h2="$(sha256sum "$t2" | awk '{print $1}')"
  if [ "$h1" != "$h2" ]; then
    rm -f "$t1" "$t2"
    echo "DET FAIL for ${name}: $h1 != $h2" >&2
    exit 1
  fi
  mv -f "$t1" "$out"
  rm -f "$t2"
  chmod 755 "$out"
  chmod 644 "$src"
  sz="$(stat -c%s "$out")"
  echo "BUILT ${name}.elf size=${sz} INTERP=0 DYN_SEC=0 NEEDED=0 DET=true sha256=${h1}"
}

build_one verify_stdlib_wave_a1
build_one verify_stdlib_wave_a2
build_one verify_stdlib_wave_a

(cd "$DIR" && sha256sum \
  verify_stdlib_wave_a1.gs verify_stdlib_wave_a1.elf \
  verify_stdlib_wave_a2.gs verify_stdlib_wave_a2.elf \
  verify_stdlib_wave_a.gs  verify_stdlib_wave_a.elf \
  build.sh > SHA256SUMS)
(cd "$DIR" && sha256sum -c SHA256SUMS)
