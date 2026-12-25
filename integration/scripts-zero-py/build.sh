#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
RT="$REPO/selfhost-pure-gs/runtime"
TMP="$(mktemp -d /tmp/gs_std_sem_index_build.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror "$DIR/gs_std_sem_index.c" -o "$TMP/gs_std_sem_index.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$TMP/gs_std_sem_index.o" \
  "$TMP/gs_rt_fs.o" "$TMP/gs_rt_proc.o" "$TMP/gs_rt_arena.o" "$TMP/gs_rt_crypto.o" \
  -o "$TMP/b1.elf"
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$TMP/gs_std_sem_index.o" \
  "$TMP/gs_rt_fs.o" "$TMP/gs_rt_proc.o" "$TMP/gs_rt_arena.o" "$TMP/gs_rt_crypto.o" \
  -o "$TMP/b2.elf"

H1="$(sha256sum "$TMP/b1.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$TMP/b2.elf" | cut -d' ' -f1)"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi

cp "$TMP/b1.elf" "$DIR/gs_std_sem_index.elf"
chmod 0755 "$DIR/gs_std_sem_index.elf"

INTERP="$(readelf -l "$DIR/gs_std_sem_index.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_std_sem_index.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_std_sem_index.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
test "$INTERP" = "0" && test "$DYN_SEC" = "0" && test "$NEEDED" = "0"

BYTES="$(stat -c%s "$DIR/gs_std_sem_index.elf")"
echo "BUILT gs_std_sem_index.elf bytes=$BYTES sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
