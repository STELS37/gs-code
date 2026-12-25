#!/bin/sh
# Deterministic zero-libc build & verification for gs_audit_zero_deps.elf
# Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_*.s (no libc, no Node, no Python).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
RT_DIR="$REPO_ROOT/selfhost-pure-gs/runtime"
WORK="$DIR/.build_tmp"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
  as --64 "$RT_DIR/$mod.s" -o "$WORK/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
  "$DIR/gs_audit_zero_deps.c" -o "$WORK/gs_audit_zero_deps.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$WORK/gs_audit_zero_deps.o" \
  "$WORK/gs_rt_fs.o" "$WORK/gs_rt_proc.o" "$WORK/gs_rt_arena.o" "$WORK/gs_rt_json.o" "$WORK/gs_rt_crypto.o" \
  -o "$WORK/r1.elf"
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$WORK/gs_audit_zero_deps.o" \
  "$WORK/gs_rt_fs.o" "$WORK/gs_rt_proc.o" "$WORK/gs_rt_arena.o" "$WORK/gs_rt_json.o" "$WORK/gs_rt_crypto.o" \
  -o "$WORK/r2.elf"

h1=$(sha256sum "$WORK/r1.elf" | cut -d' ' -f1)
h2=$(sha256sum "$WORK/r2.elf" | cut -d' ' -f1)
[ "$h1" = "$h2" ] || { echo "ERR: non-deterministic link" >&2; exit 1; }
echo "DET=true sha256=$h1"

cp -f "$WORK/r1.elf" "$DIR/gs_audit_zero_deps.elf"
chmod 0755 "$DIR/gs_audit_zero_deps.elf"

readelf_out=$(readelf -l -d "$DIR/gs_audit_zero_deps.elf" 2>&1)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK gs_audit_zero_deps.elf INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

env -i PATH="" "$DIR/gs_audit_zero_deps.elf" --check-elf64 "$DIR/gs_audit_zero_deps.elf"
env -i PATH="" "$DIR/gs_audit_zero_deps.elf" --root "$REPO_ROOT"

# Negative fail-closed test: synthetic hard violation must exit 1
mkdir -p "$WORK/neg/src"
printf 'import { z } from "zod";\n' > "$WORK/neg/src/bad.mjs"
if env -i PATH="" "$DIR/gs_audit_zero_deps.elf" --root "$WORK/neg" > "$WORK/neg.out"; then
  echo "ERR: expected fail-closed exit 1 on zod import" >&2
  exit 1
fi
echo "NEG_FAIL_CLOSED=PASS"

(cd "$DIR" && sha256sum gs_audit_zero_deps.c build_and_test.sh MANIFEST.md gs_audit_zero_deps.elf > SHA256SUMS && chmod 0644 SHA256SUMS && sha256sum -c SHA256SUMS)
echo "GS_AUDIT_ZERO_DEPS_BUILD_AND_TEST=PASS"
