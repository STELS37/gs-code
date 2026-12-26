#!/bin/sh
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
TMPDIR_WORK="$(mktemp -d /tmp/gs-wave76-80.XXXXXX)"
trap 'rm -rf "$TMPDIR_WORK"' EXIT

as --64 "$RT/gs_rt_arena.s" -o "$TMPDIR_WORK/gs_rt_arena.o"
as --64 "$RT/gs_rt_fs.s" -o "$TMPDIR_WORK/gs_rt_fs.o"
as --64 "$RT/gs_rt_proc.s" -o "$TMPDIR_WORK/gs_rt_proc.o"

SUITES="fragment_directory native_machine_thumb native_constructive_difference native_machine_region native_language_prefix"
: > SHA256SUMS

for S in $SUITES; do
    SRC="$S/${S}_core_harness.c"
    OBJ="$TMPDIR_WORK/${S}.o"
    ELF="$S/${S}_core_harness.elf"
    CHK="$TMPDIR_WORK/${S}_det.elf"

    gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
        -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
        -c "$SRC" -o "$OBJ"

    ld -static --no-dynamic-linker -s -nostdlib -e _start \
        "$OBJ" "$TMPDIR_WORK/gs_rt_arena.o" "$TMPDIR_WORK/gs_rt_fs.o" "$TMPDIR_WORK/gs_rt_proc.o" \
        -o "$ELF"

    ld -static --no-dynamic-linker -s -nostdlib -e _start \
        "$OBJ" "$TMPDIR_WORK/gs_rt_arena.o" "$TMPDIR_WORK/gs_rt_fs.o" "$TMPDIR_WORK/gs_rt_proc.o" \
        -o "$CHK"

    cmp -s "$ELF" "$CHK" && DET="true" || DET="false"
    chmod 0755 "$ELF"
    SIZE="$(stat -c%s "$ELF")"
    INTERP="$(readelf -lW "$ELF" | grep -c 'INTERP' || true)"
    DYN="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
    NEEDED="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
    ST="$(env -i PATH="" "./$ELF" --selftest)"
    echo "SUITE=$S SIZE=$SIZE DET=$DET INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED $ST"
    test "$DET" = "true"
    OPS_ORACLE="$ROOT/../../../examples/zero-libc/ops_policy_oracle_gs.elf"
    [ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
    _p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
    _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$INTERP"; _p32 "$DYN"; _p32 "$NEEDED"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
    set -- $_res
    test "${1:-2}" = "0" && test "${2:-0}" = "1"
    sha256sum "$SRC" "$ELF" >> SHA256SUMS
done

sha256sum build_all.sh >> SHA256SUMS
sha256sum -c SHA256SUMS
