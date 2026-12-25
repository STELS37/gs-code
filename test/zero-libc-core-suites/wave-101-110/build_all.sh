#!/bin/sh
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
TMPDIR_WORK="$(mktemp -d /tmp/gs-wave101-110.XXXXXX)"
trap 'rm -rf "$TMPDIR_WORK"' EXIT

as --64 "$RT/gs_rt_arena.s" -o "$TMPDIR_WORK/gs_rt_arena.o"
as --64 "$RT/gs_rt_fs.s" -o "$TMPDIR_WORK/gs_rt_fs.o"
as --64 "$RT/gs_rt_proc.s" -o "$TMPDIR_WORK/gs_rt_proc.o"

SUITES="native_tensor_portfolio native_state_maintenance evolution_knowledge_exchange native_journal_object_pages evolution_generalize native_material native_relations_store native_path native_crypto native_postgres_scram"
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
    test "$INTERP" -eq 0
    test "$DYN" -eq 0
    test "$NEEDED" -eq 0
    sha256sum "$SRC" "$ELF" >> SHA256SUMS
done

sha256sum build_all.sh verify_all.py >> SHA256SUMS
sha256sum -c SHA256SUMS
