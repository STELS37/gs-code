#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
trap 'rm -f "$DIR"/*.o /tmp/mcr_det_check.elf' EXIT

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c migration_collections_resident_core_harness.c -o migration_collections_resident_core_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    migration_collections_resident_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o migration_collections_resident_core_harness.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    migration_collections_resident_core_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o \
    -o /tmp/mcr_det_check.elf

cmp -s migration_collections_resident_core_harness.elf /tmp/mcr_det_check.elf && echo "DET=true" || echo "DET=false"
chmod 0755 migration_collections_resident_core_harness.elf
ls -la migration_collections_resident_core_harness.elf
echo "=== ELF AUDIT ==="
INTERP=$(readelf -lW migration_collections_resident_core_harness.elf | grep -c 'INTERP' || true)
DYN_SEC=$(readelf -S migration_collections_resident_core_harness.elf | grep -c 'DYNAMIC' || true)
NEEDED=$(readelf -d migration_collections_resident_core_harness.elf 2>/dev/null | grep -c 'NEEDED' || true)
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
OPS_ORACLE="../../../examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$INTERP"; _p32 "$DYN_SEC"; _p32 "$NEEDED"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "FAIL: not pure zero-libc static ELF (oracle rc=${1:-?} ok=${2:-?})" >&2
    exit 1
fi
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH="" ./migration_collections_resident_core_harness.elf --selftest
sha256sum migration_collections_resident_core_harness.c build.sh migration_collections_resident_core_harness.elf > SHA256SUMS
sha256sum -c SHA256SUMS
