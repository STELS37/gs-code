#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
RT="$REPO/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/all_trees_v7_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_all_trees_master_gate_v7.c" -o "$BUILD_TMP/gs_all_trees_master_gate_v7.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_all_trees_master_gate_v7.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_all_trees_master_gate_v7.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b2.elf"

H1="$(sha256sum "$BUILD_TMP/b1.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | cut -d' ' -f1)"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_all_trees_master_gate_v7.elf"
chmod 0755 "$DIR/gs_all_trees_master_gate_v7.elf"

INTERP="$(readelf -l "$DIR/gs_all_trees_master_gate_v7.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_all_trees_master_gate_v7.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_all_trees_master_gate_v7.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_v7_test_harness.c" -o "$BUILD_TMP/gs_v7_test_harness.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_v7_test_harness.o" -o "$DIR/gs_v7_test_harness.elf"
chmod 0755 "$DIR/gs_v7_test_harness.elf"

STAGE="$BUILD_TMP/stage"
mkdir -p \
  "$STAGE/selfhost-pure-gs/gates/all-trees" \
  "$STAGE/integration/gso-cache-zero-libc" \
  "$STAGE/selfhost-pure-gs/gates/symbol-store" \
  "$STAGE/selfhost-pure-gs/gates/capability-runtime" \
  "$STAGE/selfhost-pure-gs/gates/native-authoring-kernel-v2"

git -C "$REPO" show 3178e302:selfhost-pure-gs/gates/all-trees/gs_all_trees_master_gate.elf \
  > "$STAGE/selfhost-pure-gs/gates/all-trees/gs_all_trees_master_gate.elf"
git -C "$REPO" show 3178e302:selfhost-pure-gs/gates/all-trees/SHA256SUMS \
  > "$STAGE/selfhost-pure-gs/gates/all-trees/SHA256SUMS"

cp "$REPO/integration/gso-cache-zero-libc/gso_incremental_suite_gate.elf" \
   "$REPO/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf" \
   "$REPO/integration/gso-cache-zero-libc/gs_gso_linker_core.elf" \
   "$REPO/integration/gso-cache-zero-libc/SHA256SUMS" \
   "$STAGE/integration/gso-cache-zero-libc/"

git -C "$REPO" show 225a383a:selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf \
  > "$STAGE/selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf"
git -C "$REPO" show 225a383a:selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf \
  > "$STAGE/selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf"
git -C "$REPO" show 225a383a:selfhost-pure-gs/gates/symbol-store/SHA256SUMS \
  > "$STAGE/selfhost-pure-gs/gates/symbol-store/SHA256SUMS"

git -C "$REPO" show 6f761a11:selfhost-pure-gs/gates/capability-runtime/gs_cap_effect_gate.elf \
  > "$STAGE/selfhost-pure-gs/gates/capability-runtime/gs_cap_effect_gate.elf"
git -C "$REPO" show 6f761a11:selfhost-pure-gs/gates/capability-runtime/SHA256SUMS \
  > "$STAGE/selfhost-pure-gs/gates/capability-runtime/SHA256SUMS"

cp "$REPO/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf" \
   "$REPO/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf" \
   "$REPO/selfhost-pure-gs/gates/native-authoring-kernel-v2/SHA256SUMS" \
   "$STAGE/selfhost-pure-gs/gates/native-authoring-kernel-v2/"

env -i PATH="" "$DIR/gs_v7_test_harness.elf" "$DIR/gs_all_trees_master_gate_v7.elf" "$STAGE"

(
  cd "$DIR"
  sha256sum build_and_test.sh gs_all_trees_ci_gate.c gs_all_trees_ci_gate.elf \
            gs_all_trees_master_gate_v7.c gs_all_trees_master_gate_v7.elf \
            gs_v7_test_harness.c gs_v7_test_harness.elf > SHA256SUMS
  sha256sum -c SHA256SUMS | wc -l | awk '{print "SHA256SUMS_OK=" $1}'
)

JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
echo "JS_MJS_COUNT=$JS_MJS_COUNT"
echo "MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR"
