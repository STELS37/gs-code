#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gso_linker_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

# Assemble runtime modules into tmp
for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

# Compile freestanding zero-libc C
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_gso_linker_core.c" -o "$BUILD_TMP/gs_gso_linker_core.o"

# Deterministic link check (two independent builds must be byte-identical)
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_gso_linker_core.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_gso_linker_core.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b2.elf"

H1="$(sha256sum "$BUILD_TMP/b1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_gso_linker_core.elf"
chmod 0755 "$DIR/gs_gso_linker_core.elf"

# Verify zero-libc static ELF64 invariants
INTERP="$(readelf -l "$DIR/gs_gso_linker_core.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_gso_linker_core.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_gso_linker_core.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$DIR/gs_gso_test_runner.elf" --linker "$DIR/gs_gso_linker_core.elf" "$BUILD_TMP"

# Refresh SHA256SUMS for all tracked artifacts in directory
(
  cd "$DIR"
  sha256sum gs_gso_cache_gate.c build_and_test.sh gs_gso_cache_gate.elf \
            gs_gso_linker_core.c build_and_test_linker.sh gs_gso_linker_core.elf \
            gs_gso_test_runner.c gs_gso_test_runner.elf > SHA256SUMS
  sha256sum -c SHA256SUMS | wc -l | awk '{print "SHA256SUMS_OK=" $1}'
)

JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
echo "JS_MJS_COUNT=$JS_MJS_COUNT"
echo "MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR"
