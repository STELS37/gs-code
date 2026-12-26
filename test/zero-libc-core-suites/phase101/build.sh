#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
OUT="native_dns_storage_wire_parity_harness.elf"
DET="/tmp/native_dns_storage_wire_det_check.elf"

as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_proc.s" -o gs_rt_proc.o

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c native_dns_storage_wire_parity_harness.c -o native_dns_storage_wire_parity_harness.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    native_dns_storage_wire_parity_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o -o "$OUT"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    native_dns_storage_wire_parity_harness.o gs_rt_arena.o gs_rt_fs.o gs_rt_proc.o -o "$DET"

if cmp -s "$OUT" "$DET"; then
    echo "DET=true"
else
    echo "DET=false"
    exit 1
fi
rm -f "$DET"

INTERP=$(readelf -l "$OUT" | grep -c "INTERP" || true)
DYN_SEC=$(readelf -S "$OUT" | grep -c "\.dynamic" || true)
NEEDED=$(readelf -d "$OUT" 2>/dev/null | grep -c "NEEDED" || true)
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
OPS_ORACLE="../../../examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$INTERP"; _p32 "$DYN_SEC"; _p32 "$NEEDED"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [[ "${1:-2}" != "0" || "${2:-0}" != "1" ]]; then
    echo "FAIL: not pure zero-libc static ELF (oracle rc=${1:-?} ok=${2:-?})"
    exit 1
fi

SIZE=$(stat -c%s "$OUT")
echo "ELF_SIZE=$SIZE"

env -i PATH="" "./$OUT" --selftest

sha256sum native_dns_storage_wire_parity_harness.c build.sh verify_parity.py "$OUT" > SHA256SUMS
sha256sum -c SHA256SUMS
