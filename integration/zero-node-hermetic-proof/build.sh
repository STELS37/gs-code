#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
RT_DIR="/srv/projects/gs-code/selfhost-pure-gs/runtime"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT
CFLAGS=(-O2 -Wall -Wextra -Werror -fno-pie -no-pie -fno-stack-protector -fno-asynchronous-unwind-tables -ffreestanding -nostdlib -nostartfiles)
as --64 "$RT_DIR/gs_rt_arena.s" -o "$BUILD_DIR/gs_rt_arena.o"
as --64 "$RT_DIR/gs_rt_fs.s"    -o "$BUILD_DIR/gs_rt_fs.o"
as --64 "$RT_DIR/gs_rt_proc.s"  -o "$BUILD_DIR/gs_rt_proc.o"

find "$ROOT" -name '*.mcpbackup.*' -delete

gcc "${CFLAGS[@]}" -c "$ROOT/gs_hermetic_proof.c" -o "$BUILD_DIR/gs_hermetic_proof.o"
ld -static --build-id=none -z noexecstack --gc-sections -s -o "$ROOT/gs_hermetic_proof.elf" \
  "$BUILD_DIR/gs_hermetic_proof.o" "$BUILD_DIR/gs_rt_arena.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_proc.o"
ld -static --build-id=none -z noexecstack --gc-sections -s -o "$BUILD_DIR/gs_hermetic_proof_repro.elf" \
  "$BUILD_DIR/gs_hermetic_proof.o" "$BUILD_DIR/gs_rt_arena.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_proc.o"
H1="$(sha256sum "$ROOT/gs_hermetic_proof.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_DIR/gs_hermetic_proof_repro.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then echo "DET=false gs_hermetic_proof" >&2; exit 1; fi
chmod 755 "$ROOT/gs_hermetic_proof.elf"
INTERP="$(readelf -l "$ROOT/gs_hermetic_proof.elf" | grep -c INTERP || true)"
DYN="$(readelf -S "$ROOT/gs_hermetic_proof.elf" | grep -c DYNAMIC || true)"
NEEDED="$(readelf -d "$ROOT/gs_hermetic_proof.elf" 2>/dev/null | grep -c NEEDED || true)"
SZ="$(stat -c %s "$ROOT/gs_hermetic_proof.elf")"
echo "BUILT gs_hermetic_proof.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
