#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
WORK="$DIR/.build_tmp"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

build_one() {
  name="$1"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
    "$DIR/$name.c" -o "$WORK/$name.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start "$WORK/$name.o" -o "$WORK/${name}_r1.elf"
  ld -static --no-dynamic-linker -s -nostdlib -e _start "$WORK/$name.o" -o "$WORK/${name}_r2.elf"
  h1=$(sha256sum "$WORK/${name}_r1.elf" | cut -d' ' -f1)
  h2=$(sha256sum "$WORK/${name}_r2.elf" | cut -d' ' -f1)
  if [ "$h1" != "$h2" ]; then
    echo "DET_FAIL $name: $h1 != $h2" >&2
    exit 1
  fi
  mv "$WORK/${name}_r1.elf" "$DIR/$name.elf"
  chmod 0755 "$DIR/$name.elf"

  interp=$(readelf -l "$DIR/$name.elf" 2>/dev/null | grep -c "INTERP" || true)
  dyn=$(readelf -S "$DIR/$name.elf" 2>/dev/null | grep -c "DYNAMIC" || true)
  needed=$(readelf -d "$DIR/$name.elf" 2>/dev/null | grep -c "NEEDED" || true)
  if [ "$interp" != "0" ] || [ "$dyn" != "0" ] || [ "$needed" != "0" ]; then
    echo "ZERO_LIBC_FAIL $name: interp=$interp dyn=$dyn needed=$needed" >&2
    exit 1
  fi
  size=$(wc -c < "$DIR/$name.elf")
  echo "BUILT $name.elf bytes=$size DET=true INTERP=0 DYN_SEC=0 NEEDED=0 sha256=$h1"
}

build_one gs_bench_decl_impact
build_one gs_bench_merkle_policy
build_one gs_bench_parity_gate

env -i PATH="" "$DIR/gs_bench_parity_gate.elf" "$DIR"

(cd "$DIR" && sha256sum \
  gs_bench_decl_impact.c gs_bench_decl_impact.elf \
  gs_bench_merkle_policy.c gs_bench_merkle_policy.elf \
  gs_bench_parity_gate.c gs_bench_parity_gate.elf \
  build_and_test.sh > SHA256SUMS)
(cd "$DIR" && sha256sum -c SHA256SUMS)
echo "JS_MJS_COUNT=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
echo "MCPBACKUP_COUNT=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
