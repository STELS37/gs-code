#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
TMP="$(mktemp -d /tmp/gs-slt-build.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT
for m in gs_rt_fs gs_rt_arena gs_rt_proc gs_rt_crypto; do
  as --64 "$RT/$m.s" -o "$TMP/$m.o"
done
gcc -O2 -nostdlib -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables \
  -Wall -Wextra -Werror -c "$DIR/gs_slteshka_verify.c" -o "$TMP/gs_slteshka_verify.o"
ld -static -nostdlib --build-id=none -z noexecstack -e _start \
  "$TMP/gs_slteshka_verify.o" "$TMP/gs_rt_fs.o" "$TMP/gs_rt_arena.o" "$TMP/gs_rt_proc.o" "$TMP/gs_rt_crypto.o" \
  -o "$DIR/gs_slteshka_verify.elf"
strip --strip-all "$DIR/gs_slteshka_verify.elf"
chmod 755 "$DIR/gs_slteshka_verify.elf"
ld -static -nostdlib --build-id=none -z noexecstack -e _start \
  "$TMP/gs_slteshka_verify.o" "$TMP/gs_rt_fs.o" "$TMP/gs_rt_arena.o" "$TMP/gs_rt_proc.o" "$TMP/gs_rt_crypto.o" \
  -o "$TMP/det2.elf"
strip --strip-all "$TMP/det2.elf"
H1="$(sha256sum "$DIR/gs_slteshka_verify.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP/det2.elf" | awk '{print $1}')"
[ "$H1" = "$H2" ]
echo "DET=true gs_slteshka_verify.elf size=$(stat -c%s "$DIR/gs_slteshka_verify.elf") sha256=$H1"
