#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
trap 'rm -f "$DIR"/*.o /tmp/clch_det_check.elf' EXIT

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c constructive_linear_core_harness.c -o constructive_linear_core_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    constructive_linear_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o constructive_linear_core_harness.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    constructive_linear_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o /tmp/clch_det_check.elf

cmp -s constructive_linear_core_harness.elf /tmp/clch_det_check.elf && echo "DET=true" || echo "DET=false"
chmod 0755 constructive_linear_core_harness.elf
ls -la constructive_linear_core_harness.elf
echo "=== ELF AUDIT ==="
readelf -lW constructive_linear_core_harness.elf | grep -c 'INTERP' || echo "INTERP=0"
readelf -S constructive_linear_core_harness.elf | grep -c 'DYNAMIC' || echo "DYN_SEC=0"
(readelf -d constructive_linear_core_harness.elf 2>/dev/null | grep -c 'NEEDED') || echo "NEEDED=0"
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH="" ./constructive_linear_core_harness.elf --selftest
sha256sum constructive_linear_core_harness.c build.sh verify_parity.py constructive_linear_core_harness.elf > SHA256SUMS
sha256sum -c SHA256SUMS
