#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT_DIR="/srv/projects/gs-code/selfhost-pure-gs/runtime"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT

CFLAGS=(
  -O2 -Wall -Wextra -Werror
  -fno-pie -no-pie
  -fno-stack-protector
  -fno-asynchronous-unwind-tables
  -ffreestanding -nostdlib -nostartfiles
)

as --64 "$RT_DIR/gs_rt_arena.s" -o "$BUILD_DIR/gs_rt_arena.o"
as --64 "$RT_DIR/gs_rt_fs.s"    -o "$BUILD_DIR/gs_rt_fs.o"
as --64 "$RT_DIR/gs_rt_proc.s"  -o "$BUILD_DIR/gs_rt_proc.o"

gcc "${CFLAGS[@]}" -c "$DIR/gs_greenchat_finance_technical_preflight.c" -o "$BUILD_DIR/gs_greenchat_finance_technical_preflight.o"

ld -static --build-id=none -z noexecstack --gc-sections -s \
  -o "$DIR/gs_greenchat_finance_technical_preflight.elf" \
  "$BUILD_DIR/gs_greenchat_finance_technical_preflight.o" \
  "$BUILD_DIR/gs_rt_arena.o" \
  "$BUILD_DIR/gs_rt_fs.o" \
  "$BUILD_DIR/gs_rt_proc.o"

ld -static --build-id=none -z noexecstack --gc-sections -s \
  -o "$BUILD_DIR/gs_greenchat_finance_technical_preflight_repro.elf" \
  "$BUILD_DIR/gs_greenchat_finance_technical_preflight.o" \
  "$BUILD_DIR/gs_rt_arena.o" \
  "$BUILD_DIR/gs_rt_fs.o" \
  "$BUILD_DIR/gs_rt_proc.o"

H1="$(sha256sum "$DIR/gs_greenchat_finance_technical_preflight.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_DIR/gs_greenchat_finance_technical_preflight_repro.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false H1=$H1 H2=$H2" >&2
  exit 1
fi
chmod 755 "$DIR/gs_greenchat_finance_technical_preflight.elf"
echo "DET=true SHA256=$H1"
