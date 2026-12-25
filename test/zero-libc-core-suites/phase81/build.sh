#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
trap 'rm -f "$DIR"/*.o /tmp/ncm_det_check.elf' EXIT

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c native_context_membership_core_harness.c -o native_context_membership_core_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    native_context_membership_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o native_context_membership_core_harness.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    native_context_membership_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o /tmp/ncm_det_check.elf

cmp -s native_context_membership_core_harness.elf /tmp/ncm_det_check.elf && echo "DET=true" || echo "DET=false"
chmod 0755 native_context_membership_core_harness.elf
ls -la native_context_membership_core_harness.elf
echo "INTERP=$(readelf -lW native_context_membership_core_harness.elf | grep -c 'INTERP' || true)"
echo "DYN_SEC=$(readelf -S native_context_membership_core_harness.elf | grep -c 'DYNAMIC' || true)"
echo "NEEDED=$(readelf -d native_context_membership_core_harness.elf 2>/dev/null | grep -c 'NEEDED' || true)"
env -i PATH="" ./native_context_membership_core_harness.elf --selftest
sha256sum native_context_membership_core_harness.c build.sh native_context_membership_core_harness.elf > SHA256SUMS
sha256sum -c SHA256SUMS
