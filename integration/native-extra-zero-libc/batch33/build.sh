#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$DIR/../../.." && pwd)"
RT_FS="$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_fs.s"
RT_ARENA="$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_arena.s"
OUT="$DIR/native_balance_dioph_gate.elf"
TMP_BUILD="$(mktemp -d /tmp/gs-b33-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

gcc -O2 -nostdlib -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables \
    -Wall -Wextra -Werror -c "$DIR/native_balance_dioph_gate.c" -o "$TMP_BUILD/main.o"
as --64 "$RT_FS" -o "$TMP_BUILD/gs_rt_fs.o"
as --64 "$RT_ARENA" -o "$TMP_BUILD/gs_rt_arena.o"
ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/main.o" "$TMP_BUILD/gs_rt_fs.o" "$TMP_BUILD/gs_rt_arena.o" -o "$OUT"
strip --strip-all "$OUT"

# Determinism check
ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/main.o" "$TMP_BUILD/gs_rt_fs.o" "$TMP_BUILD/gs_rt_arena.o" -o "$TMP_BUILD/out2.elf"
strip --strip-all "$TMP_BUILD/out2.elf"
H1="$(sha256sum "$OUT" | awk '{print $1}')"
H2="$(sha256sum "$TMP_BUILD/out2.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
    echo "DET=false $H1 != $H2" >&2
    exit 1
fi
echo "DET=true $H1"

INTERP="$(readelf -lW "$OUT" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -SW "$OUT" | grep -c '\.dynamic' || true)"
NEEDED="$(readelf -dW "$OUT" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [[ "$INTERP" != "0" || "$DYN_SEC" != "0" || "$NEEDED" != "0" ]]; then
    exit 1
fi

(cd "$DIR" && sha256sum native_balance_dioph_gate.c build.sh verify_parity.py native_balance_dioph_gate.elf > SHA256SUMS)
ls -la "$OUT"
