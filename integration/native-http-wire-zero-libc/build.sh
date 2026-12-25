#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR="$DIR/../../selfhost-pure-gs/runtime"
BUILD_DIR=$(mktemp -d /tmp/gs-http-wire-build.XXXXXX)
trap 'rm -rf "$BUILD_DIR"' EXIT

cd "$DIR"

# Assemble reusable pure-GS runtime modules (zero libc)
as --64 "$RT_DIR/gs_rt_fs.s" -o "$BUILD_DIR/gs_rt_fs.o"
as --64 "$RT_DIR/gs_rt_arena.s" -o "$BUILD_DIR/gs_rt_arena.o"

# Compile freestanding HTTP/1.1 + base64url wire codec & link static zero-libc ELF64
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  gs_http1_wire_codec.c -o "$BUILD_DIR/codec.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_DIR/codec.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_arena.o" \
  -o "$DIR/gs_http1_wire_codec.elf"
chmod 0755 "$DIR/gs_http1_wire_codec.elf"

# Zero-libc ELF64 invariant check
READELF_OUT=$(readelf -l -d "$DIR/gs_http1_wire_codec.elf" 2>&1)
INTERP_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'INTERP' || true)
DYN_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'DYNAMIC' || true)
NEEDED_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c '(NEEDED)' || true)
echo "ELF_CHECK INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
test "$INTERP_CNT" -eq 0
test "$DYN_CNT" -eq 0
test "$NEEDED_CNT" -eq 0

# Generate SHA256SUMS
sha256sum gs_http1_wire_codec.c gs_http1_wire_codec.elf build.sh verify_parity.py > "$DIR/SHA256SUMS"
echo "BUILD_OK"
