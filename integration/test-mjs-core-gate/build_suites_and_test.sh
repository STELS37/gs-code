#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
RT="$REPO/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gs_suites_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

build_one() {
  local name="$1"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -Os -Wall -Wextra -Werror \
    "$DIR/$name.c" -o "$BUILD_TMP/$name.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$BUILD_TMP/$name.o" \
    "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
    "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
    -o "$BUILD_TMP/${name}_1.elf"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$BUILD_TMP/$name.o" \
    "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
    "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
    -o "$BUILD_TMP/${name}_2.elf"
  local h1 h2
  h1="$(sha256sum "$BUILD_TMP/${name}_1.elf" | awk '{print $1}')"
  h2="$(sha256sum "$BUILD_TMP/${name}_2.elf" | awk '{print $1}')"
  if [ "$h1" != "$h2" ]; then echo "DET=false $name"; exit 1; fi
  cp "$BUILD_TMP/${name}_1.elf" "$DIR/$name.elf"
  chmod 0755 "$DIR/$name.elf"
  local interp dyn needed sz
  sz="$(stat -c '%s' "$DIR/$name.elf")"
  interp="$(readelf -l "$DIR/$name.elf" | grep -c 'INTERP' || true)"
  dyn="$(readelf -S "$DIR/$name.elf" | grep -c 'DYNAMIC' || true)"
  needed="$(readelf -d "$DIR/$name.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
  echo "BUILT=$name bytes=$sz DET=true sha256=$h1 INTERP=$interp DYN_SEC=$dyn NEEDED=$needed"
  if [ "$interp" != "0" ] || [ "$dyn" != "0" ] || [ "$needed" != "0" ]; then exit 1; fi
  env -i PATH="" "$DIR/$name.elf" --selftest
  env -i PATH="" "$DIR/$name.elf" verify-all "$REPO"
  # Fail-closed negative checks
  if env -i PATH="" "$DIR/$name.elf" >/dev/null 2>&1; then exit 1; fi
  if env -i PATH="" "$DIR/$name.elf" verify-all >/dev/null 2>&1; then exit 1; fi
  if env -i PATH="" "$DIR/$name.elf" bogus >/dev/null 2>&1; then exit 1; fi
  if env -i PATH="" "$DIR/$name.elf" verify-all "$BUILD_TMP" >/dev/null 2>&1; then exit 1; fi
}

build_one gs_test_mjs_base_suite
build_one gs_test_mjs_evolution_suite

# O_NOFOLLOW=0400000 symlink reject test
mkdir -p "$BUILD_TMP/symrepo/test"
ln -s "$REPO/test/graph.test.mjs" "$BUILD_TMP/symrepo/test/agent-ecosystem.test.mjs"
ln -s "$REPO/test/evolution.test.mjs" "$BUILD_TMP/symrepo/test/evolution-agenda.test.mjs"
if env -i PATH="" "$DIR/gs_test_mjs_base_suite.elf" verify-all "$BUILD_TMP/symrepo" >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$DIR/gs_test_mjs_evolution_suite.elf" verify-all "$BUILD_TMP/symrepo" >/dev/null 2>&1; then exit 1; fi
echo "NEG_FAIL_CLOSED=10/10 PASS (incl O_NOFOLLOW_SYMLINK_REJECT)"
