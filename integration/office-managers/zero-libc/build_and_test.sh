#!/bin/sh
# Deterministic zero-libc build & verification for om_policy_gate.elf
# Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_*.s (no libc, no Node, no Python).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
WORK="$DIR/.build_tmp"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
  as --64 "$RT_DIR/$mod.s" -o "$WORK/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
  "$DIR/om_policy_gate.c" -o "$WORK/om_policy_gate.o"

# Deterministic 2x link check
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$WORK/om_policy_gate.o" \
  "$WORK/gs_rt_fs.o" "$WORK/gs_rt_proc.o" "$WORK/gs_rt_arena.o" "$WORK/gs_rt_json.o" "$WORK/gs_rt_crypto.o" \
  -o "$WORK/r1.elf"
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$WORK/om_policy_gate.o" \
  "$WORK/gs_rt_fs.o" "$WORK/gs_rt_proc.o" "$WORK/gs_rt_arena.o" "$WORK/gs_rt_json.o" "$WORK/gs_rt_crypto.o" \
  -o "$WORK/r2.elf"

h1=$(sha256sum "$WORK/r1.elf" | cut -d' ' -f1)
h2=$(sha256sum "$WORK/r2.elf" | cut -d' ' -f1)
[ "$h1" = "$h2" ] || { echo "ERR: non-deterministic link" >&2; exit 1; }
echo "DET=true sha256=$h1"

cp -f "$WORK/r1.elf" "$DIR/om_policy_gate.elf"
chmod 0755 "$DIR/om_policy_gate.elf"

# Zero-libc ELF64 invariants
readelf_out=$(readelf -l -d "$DIR/om_policy_gate.elf" 2>&1)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK om_policy_gate.elf INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

# Self-test & ELF64 self-check under empty environment
env -i PATH="" "$DIR/om_policy_gate.elf" --verify-all
env -i PATH="" "$DIR/om_policy_gate.elf" --verify-all --json
env -i PATH="" "$DIR/om_policy_gate.elf" --check-elf64 "$DIR/om_policy_gate.elf"

# Checksum manifest
(cd "$DIR" && sha256sum om_policy_gate.c build_and_test.sh MANIFEST.md om_policy_gate.elf > SHA256SUMS && chmod 0644 SHA256SUMS && sha256sum -c SHA256SUMS)
echo "OM_POLICY_GATE_BUILD_AND_TEST=PASS"
