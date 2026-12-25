#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
trap 'rm -f "$DIR"/*.o /tmp/nrpr_det_check.elf' EXIT

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c native_record_path_refinement_core_harness.c -o native_record_path_refinement_core_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    native_record_path_refinement_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o native_record_path_refinement_core_harness.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    native_record_path_refinement_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o /tmp/nrpr_det_check.elf

cmp -s native_record_path_refinement_core_harness.elf /tmp/nrpr_det_check.elf && echo "DET=true" || echo "DET=false"
chmod 0755 native_record_path_refinement_core_harness.elf
ls -la native_record_path_refinement_core_harness.elf
echo "=== ELF AUDIT ==="
readelf -lW native_record_path_refinement_core_harness.elf | grep -c 'INTERP' || echo "INTERP=0"
readelf -S native_record_path_refinement_core_harness.elf | grep -c 'DYNAMIC' || echo "DYN_SEC=0"
(readelf -d native_record_path_refinement_core_harness.elf 2>/dev/null | grep -c 'NEEDED') || echo "NEEDED=0"
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH="" ./native_record_path_refinement_core_harness.elf --selftest
sha256sum native_record_path_refinement_core_harness.c build.sh verify_parity.py native_record_path_refinement_core_harness.elf > SHA256SUMS
sha256sum -c SHA256SUMS
