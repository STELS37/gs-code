#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
GATE="$DIR/gs_arena_dedup_gate.elf"
SCANNER="$DIR/gs_arena_dedup_scanner.elf"
BUILD_TMP="$(mktemp -d /tmp/agentic_arena_suite_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_arena_suite_gate.c" -o "$BUILD_TMP/gs_arena_suite_gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_suite_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/g1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_suite_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/g2.elf"

H1="$(sha256sum "$BUILD_TMP/g1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/g2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/g1.elf" "$DIR/gs_arena_suite_gate.elf"
chmod 0755 "$DIR/gs_arena_suite_gate.elf"

INTERP="$(readelf -l "$DIR/gs_arena_suite_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_arena_suite_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_arena_suite_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$DIR/gs_arena_test_runner.elf" --suite "$DIR/gs_arena_suite_gate.elf" "$GATE" "$SCANNER" "$BUILD_TMP"

cd "$DIR"
sha256sum gs_arena_dedup_gate.c gs_arena_dedup_gate.elf build_and_test.sh \
          gs_arena_dedup_scanner.c gs_arena_dedup_scanner.elf build_and_test_scanner.sh \
          gs_arena_suite_gate.c gs_arena_suite_gate.elf build_and_test_suite.sh \
          gs_arena_test_runner.c gs_arena_test_runner.elf > SHA256SUMS
sha256sum -c SHA256SUMS
JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*mcpbackup*' | wc -l)"
echo "SHA256SUMS_OK=$(wc -l < SHA256SUMS) JS_MJS_COUNT=$JS_MJS_COUNT MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR/gs_arena_suite_gate.elf"
sha256sum "$DIR/gs_arena_suite_gate.elf"
