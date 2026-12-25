#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT_FS="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s"
RT_ARENA="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_arena.s"
RT_PROC="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_proc.s"
RT_CRYPTO="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_crypto.s"
TMP_BUILD="$(mktemp -d /tmp/gs-gc-runner-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

as --64 "$RT_FS"     -o "$TMP_BUILD/gs_rt_fs.o"
as --64 "$RT_ARENA"  -o "$TMP_BUILD/gs_rt_arena.o"
as --64 "$RT_PROC"   -o "$TMP_BUILD/gs_rt_proc.o"
as --64 "$RT_CRYPTO" -o "$TMP_BUILD/gs_rt_crypto.o"

OUT="$DIR/gs_gc_batch_runner.elf"
gcc -O2 -nostdlib -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables \
    -Wall -Wextra -Werror -c "$DIR/gs_gc_batch_runner.c" -o "$TMP_BUILD/gs_gc_batch_runner.o"
ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/gs_gc_batch_runner.o" "$TMP_BUILD/gs_rt_fs.o" "$TMP_BUILD/gs_rt_arena.o" \
    "$TMP_BUILD/gs_rt_proc.o" "$TMP_BUILD/gs_rt_crypto.o" -o "$OUT"
strip --strip-all "$OUT"
chmod 755 "$OUT"

ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/gs_gc_batch_runner.o" "$TMP_BUILD/gs_rt_fs.o" "$TMP_BUILD/gs_rt_arena.o" \
    "$TMP_BUILD/gs_rt_proc.o" "$TMP_BUILD/gs_rt_crypto.o" -o "$TMP_BUILD/gs_gc_batch_runner.2.elf"
strip --strip-all "$TMP_BUILD/gs_gc_batch_runner.2.elf"

H1="$(sha256sum "$OUT" | awk '{print $1}')"
H2="$(sha256sum "$TMP_BUILD/gs_gc_batch_runner.2.elf" | awk '{print $1}')"
SZ="$(stat -c%s "$OUT")"
if [[ "$H1" != "$H2" ]]; then
    echo "DET=false gs_gc_batch_runner $H1 != $H2" >&2
    exit 1
fi
INTERP="$(readelf -lW "$OUT" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -SW "$OUT" | grep -c '\.dynamic' || true)"
NEEDED="$(readelf -dW "$OUT" 2>/dev/null | grep -c 'NEEDED' || true)"
if [[ "$INTERP" != "0" || "$DYN_SEC" != "0" || "$NEEDED" != "0" ]]; then
    echo "ELF_CHECK_FAIL INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED" >&2
    exit 1
fi
echo "DET=true gs_gc_batch_runner.elf size=$SZ sha256=$H1 INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
