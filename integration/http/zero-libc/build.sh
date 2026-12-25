#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
cd "$DIR"
trap 'rm -f "$DIR"/*.o "$DIR/gs_http_wallet_client_b.elf"' EXIT

for mod in gs_rt_arena gs_rt_fs gs_rt_json gs_rt_proc gs_rt_net gs_rt_http gs_rt_crypto; do
    as --64 "$RT/$mod.s" -o "$DIR/$mod.o"
done

gcc -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -fno-asynchronous-unwind-tables -Os -Wall -Wextra \
    -c gs_http_wallet_client.c -o gs_http_wallet_client.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    gs_http_wallet_client.o \
    gs_rt_arena.o gs_rt_fs.o gs_rt_json.o gs_rt_proc.o gs_rt_net.o gs_rt_http.o gs_rt_crypto.o \
    -o gs_http_wallet_client.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
    gs_http_wallet_client.o \
    gs_rt_arena.o gs_rt_fs.o gs_rt_json.o gs_rt_proc.o gs_rt_net.o gs_rt_http.o gs_rt_crypto.o \
    -o gs_http_wallet_client_b.elf

cmp -s gs_http_wallet_client.elf gs_http_wallet_client_b.elf && echo "DET=true" || (echo "DET=false" && exit 1)
rm -f gs_http_wallet_client_b.elf
chmod 0755 gs_http_wallet_client.elf
ls -la gs_http_wallet_client.elf
echo "=== ELF AUDIT ==="
readelf -lW gs_http_wallet_client.elf | grep -c 'INTERP' || echo "INTERP=0"
readelf -S gs_http_wallet_client.elf | grep -c 'DYNAMIC' || echo "DYN_SEC=0"
(readelf -d gs_http_wallet_client.elf 2>/dev/null | grep -c 'NEEDED') || echo "NEEDED=0"
echo "=== SELFTEST (env -i PATH='') ==="
env -i PATH="" ./gs_http_wallet_client.elf --selftest
