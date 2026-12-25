#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR="$DIR/../../selfhost-pure-gs/runtime"
BUILD_DIR=$(mktemp -d /tmp/gs-storage-contract-build.XXXXXX)
trap 'rm -rf "$BUILD_DIR"' EXIT

cd "$DIR"

as --64 "$RT_DIR/gs_rt_fs.s" -o "$BUILD_DIR/gs_rt_fs.o"
as --64 "$RT_DIR/gs_rt_arena.s" -o "$BUILD_DIR/gs_rt_arena.o"

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  native_storage_contract_gate.c -o "$BUILD_DIR/gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_DIR/gate.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_arena.o" \
  -o "$DIR/native_storage_contract_gate.elf"
chmod 0755 "$DIR/native_storage_contract_gate.elf"

READELF_OUT=$(readelf -l -d "$DIR/native_storage_contract_gate.elf" 2>&1)
INTERP_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'INTERP' || true)
DYN_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'DYNAMIC' || true)
NEEDED_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c '(NEEDED)' || true)
echo "STORAGE_ELF_CHECK INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
test "$INTERP_CNT" -eq 0
test "$DYN_CNT" -eq 0
test "$NEEDED_CNT" -eq 0

sha256sum native_storage_contract_gate.c native_storage_contract_gate.elf build.sh > "$DIR/SHA256SUMS"
echo "STORAGE_BUILD_OK"
