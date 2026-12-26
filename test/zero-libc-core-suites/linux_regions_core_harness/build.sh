#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
trap 'rm -f "$DIR"/*.o /tmp/lrch_det_check.elf' EXIT

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c linux_regions_core_harness.c -o linux_regions_core_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    linux_regions_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o linux_regions_core_harness.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    linux_regions_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o /tmp/lrch_det_check.elf

cmp -s linux_regions_core_harness.elf /tmp/lrch_det_check.elf && echo "DET=true" || echo "DET=false"
chmod 0755 linux_regions_core_harness.elf
ls -la linux_regions_core_harness.elf
echo "=== ELF AUDIT (pure-GS oracle) ==="
REPO_ROOT="$(cd "$DIR/../../.." && pwd)"
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_i="$(readelf -lW linux_regions_core_harness.elf 2>/dev/null | grep -c 'INTERP' || true)"
_d="$(readelf -SW linux_regions_core_harness.elf 2>/dev/null | grep -c 'DYNAMIC' || true)"
_n="$(readelf -dW linux_regions_core_harness.elf 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$_i DYN_SEC=$_d NEEDED=$_n"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
[ "${1:-2}" = "0" ] && [ "${2:-0}" = "1" ] || { echo "ERR: zero-libc oracle rejected linux_regions_core_harness.elf" >&2; exit 1; }
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH="" ./linux_regions_core_harness.elf --selftest
sha256sum linux_regions_core_harness.c build.sh linux_regions_core_harness.elf > SHA256SUMS
sha256sum -c SHA256SUMS
