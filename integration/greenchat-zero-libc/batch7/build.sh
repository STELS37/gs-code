#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
OUT="$DIR/gs_greenchat_external_market_exposure_policy.elf"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

build_one() {
  local dst="$1"
  local objs=()
  for mod in gs_rt_arena gs_rt_fs gs_rt_json gs_rt_crypto; do
    as --64 "$RT/$mod.s" -o "$TMP/$mod.o"
    objs+=("$TMP/$mod.o")
  done
  gcc -O2 -Wall -Wextra -fno-pie -no-pie -fno-stack-protector -fno-asynchronous-unwind-tables \
      -ffreestanding -nostdlib -nostartfiles -c "$DIR/gs_greenchat_external_market_exposure_policy.c" -o "$TMP/main.o"
  objs+=("$TMP/main.o")
  ld -static --build-id=none -z noexecstack --gc-sections -s -o "$dst" "${objs[@]}"
}

build_one "$TMP/a.elf"
build_one "$TMP/b.elf"
H1="$(sha256sum "$TMP/a.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP/b.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi
echo "DET=true"
mv "$TMP/a.elf" "$OUT"
chmod 0755 "$OUT"
ls -la "$OUT"
echo "=== ELF AUDIT ==="
readelf -l "$OUT" | grep -c INTERP || true
readelf -S "$OUT" | grep -c DYNAMIC || true
readelf -d "$OUT" | grep -c NEEDED || true
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH='' "$OUT" --selftest
