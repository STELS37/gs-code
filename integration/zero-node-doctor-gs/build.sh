#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT
find "$ROOT" -name '*.mcpbackup.*' -delete
gcc -O2 -Wall -Wextra -Werror -fno-pie -no-pie -fno-stack-protector -fno-asynchronous-unwind-tables -ffreestanding -nostdlib -nostartfiles -c "$ROOT/gs_zero_node_doctor.c" -o "$BUILD_DIR/doc.o"
ld -static --build-id=none -z noexecstack --gc-sections -s -o "$ROOT/gs_zero_node_doctor.elf" "$BUILD_DIR/doc.o"
ld -static --build-id=none -z noexecstack --gc-sections -s -o "$BUILD_DIR/doc_repro.elf" "$BUILD_DIR/doc.o"
H1="$(sha256sum "$ROOT/gs_zero_node_doctor.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_DIR/doc_repro.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then echo "DET=false gs_zero_node_doctor" >&2; exit 1; fi
chmod 755 "$ROOT/gs_zero_node_doctor.elf"
INTERP="$(readelf -l "$ROOT/gs_zero_node_doctor.elf" | grep -c INTERP || true)"
DYN="$(readelf -S "$ROOT/gs_zero_node_doctor.elf" | grep -c DYNAMIC || true)"
NEEDED="$(readelf -d "$ROOT/gs_zero_node_doctor.elf" 2>/dev/null | grep -c NEEDED || true)"
SZ="$(stat -c %s "$ROOT/gs_zero_node_doctor.elf")"
echo "BUILT gs_zero_node_doctor.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
