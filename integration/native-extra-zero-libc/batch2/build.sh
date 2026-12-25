#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RT_DIR="$DIR/../../../selfhost-pure-gs/runtime"
OUT="$DIR/native_context_membership_gate.elf"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

build_once() {
  local work="$1"
  as --64 "$RT_DIR/gs_rt_fs.s" -o "$work/gs_rt_fs.o"
  as --64 "$RT_DIR/gs_rt_arena.s" -o "$work/gs_rt_arena.o"
  as --64 "$RT_DIR/gs_rt_crypto.s" -o "$work/gs_rt_crypto.o"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
    -Wall -Wextra -Werror \
    "$DIR/native_context_membership_gate.c" -o "$work/native_context_membership_gate.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$work/native_context_membership_gate.o" "$work/gs_rt_fs.o" "$work/gs_rt_arena.o" "$work/gs_rt_crypto.o" \
    -o "$work/native_context_membership_gate.elf"
}

build_once "$TMP1"
build_once "$TMP2"

H1="$(sha256sum "$TMP1/native_context_membership_gate.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP2/native_context_membership_gate.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi
echo "DET=true sha256=$H1"

cp -f "$TMP1/native_context_membership_gate.elf" "$OUT"
chmod 0755 "$OUT"

INTERP_CNT="$(readelf -l "$OUT" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -l "$OUT" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$OUT" | grep -c '(NEEDED)' || true)"

echo "INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
if [[ "$INTERP_CNT" != "0" || "$DYN_CNT" != "0" || "$NEEDED_CNT" != "0" ]]; then
  echo "FAIL: ELF is not zero-libc static!" >&2
  exit 1
fi

(
  cd "$DIR"
  sha256sum build.sh native_context_membership_gate.c native_context_membership_gate.elf verify_parity.py > SHA256SUMS
)
echo "BUILD_OK size=$(stat -c%s "$OUT")"
