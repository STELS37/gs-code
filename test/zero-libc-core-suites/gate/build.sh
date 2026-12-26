#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$DIR/../../.." && pwd)"
RT_FS="$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_fs.s"
RT_ARENA="$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_arena.s"
RT_PROC="$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_proc.s"
RT_CRYPTO="$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_crypto.s"
OUT="$DIR/core_tests_suite_gate.elf"
TMP_BUILD="$(mktemp -d /tmp/gs-core-tests-gate-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

gcc -O2 -nostdlib -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables \
    -Wall -Wextra -Werror -c "$DIR/core_tests_suite_gate.c" -o "$TMP_BUILD/main.o"
as --64 "$RT_FS"     -o "$TMP_BUILD/gs_rt_fs.o"
as --64 "$RT_ARENA"  -o "$TMP_BUILD/gs_rt_arena.o"
as --64 "$RT_PROC"   -o "$TMP_BUILD/gs_rt_proc.o"
as --64 "$RT_CRYPTO" -o "$TMP_BUILD/gs_rt_crypto.o"

ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/main.o" \
    "$TMP_BUILD/gs_rt_fs.o" \
    "$TMP_BUILD/gs_rt_arena.o" \
    "$TMP_BUILD/gs_rt_proc.o" \
    "$TMP_BUILD/gs_rt_crypto.o" \
    -o "$OUT"
strip --strip-all "$OUT"
chmod 755 "$OUT"

# Determinism check
ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/main.o" \
    "$TMP_BUILD/gs_rt_fs.o" \
    "$TMP_BUILD/gs_rt_arena.o" \
    "$TMP_BUILD/gs_rt_proc.o" \
    "$TMP_BUILD/gs_rt_crypto.o" \
    -o "$TMP_BUILD/out2.elf"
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
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$INTERP"; _p32 "$DYN_SEC"; _p32 "$NEEDED"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [[ "${1:-2}" != "0" || "${2:-0}" != "1" ]]; then
    echo "ERR: zero-libc oracle rejected $OUT (rc=${1:-?} ok=${2:-?})" >&2
    exit 1
fi

(cd "$DIR" && sha256sum core_tests_suite_gate.c build.sh core_tests_suite_gate.elf > SHA256SUMS)
ls -la "$OUT"
