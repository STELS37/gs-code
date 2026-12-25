#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
trap 'rm -f "$DIR"/*.o /tmp/fd_det_check.elf' EXIT

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c fragment_directory_core_harness.c -o fragment_directory_core_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    fragment_directory_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o fragment_directory_core_harness.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    fragment_directory_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o /tmp/fd_det_check.elf

cmp -s fragment_directory_core_harness.elf /tmp/fd_det_check.elf && echo "DET=true" || echo "DET=false"
chmod 0755 fragment_directory_core_harness.elf
ls -la fragment_directory_core_harness.elf
echo "INTERP=$(readelf -lW fragment_directory_core_harness.elf | grep -c 'INTERP' || true)"
echo "DYN_SEC=$(readelf -S fragment_directory_core_harness.elf | grep -c 'DYNAMIC' || true)"
echo "NEEDED=$(readelf -d fragment_directory_core_harness.elf 2>/dev/null | grep -c 'NEEDED' || true)"
env -i PATH="" ./fragment_directory_core_harness.elf --selftest
sha256sum fragment_directory_core_harness.c build.sh fragment_directory_core_harness.elf > SHA256SUMS
sha256sum -c SHA256SUMS
