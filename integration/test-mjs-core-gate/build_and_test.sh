#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
RT="$REPO/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gs_mc_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto gs_rt_json gs_rt_http gs_rt_net gs_rt_time; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_test_mjs_core_gate.c" -o "$BUILD_TMP/gs_test_mjs_core_gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_test_mjs_core_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  "$BUILD_TMP/gs_rt_json.o" "$BUILD_TMP/gs_rt_http.o" \
  "$BUILD_TMP/gs_rt_net.o" "$BUILD_TMP/gs_rt_time.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_test_mjs_core_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  "$BUILD_TMP/gs_rt_json.o" "$BUILD_TMP/gs_rt_http.o" \
  "$BUILD_TMP/gs_rt_net.o" "$BUILD_TMP/gs_rt_time.o" \
  -o "$BUILD_TMP/b2.elf"

H1="$(sha256sum "$BUILD_TMP/b1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true sha256=$H1"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_test_mjs_core_gate.elf"
chmod 0755 "$DIR/gs_test_mjs_core_gate.elf"

INTERP="$(readelf -l "$DIR/gs_test_mjs_core_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_test_mjs_core_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_test_mjs_core_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" --selftest
env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" verify-all "$REPO"

# Negative fail-closed tests
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" verify-all >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" bogus >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" verify-all "$BUILD_TMP" >/dev/null 2>&1; then exit 1; fi
echo "NEG_FAIL_CLOSED=4/4 PASS"

# Zero-libc RFC differential parity check (replaces node --input-type=module)
env -i PATH="" "$DIR/gs_test_mjs_diff_vectors.elf"
