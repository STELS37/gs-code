#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
trap 'rm -f "$DIR"/*.o /tmp/rtpch_det_check.elf' EXIT

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c row_table_page_core_harness.c -o row_table_page_core_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    row_table_page_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o row_table_page_core_harness.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    row_table_page_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o /tmp/rtpch_det_check.elf

cmp -s row_table_page_core_harness.elf /tmp/rtpch_det_check.elf && echo "DET=true" || echo "DET=false"
chmod 0755 row_table_page_core_harness.elf
ls -la row_table_page_core_harness.elf
echo "=== ELF AUDIT === "
readelf -lW row_table_page_core_harness.elf | grep -c 'INTERP' || echo "INTERP=0"
readelf -S row_table_page_core_harness.elf | grep -c 'DYNAMIC' || echo "DYN_SEC=0"
(readelf -d row_table_page_core_harness.elf 2>/dev/null | grep -c 'NEEDED') || echo "NEEDED=0"
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH="" ./row_table_page_core_harness.elf --selftest
sha256sum row_table_page_core_harness.c build.sh verify_parity.py row_table_page_core_harness.elf > SHA256SUMS
sha256sum -c SHA256SUMS
