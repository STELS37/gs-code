#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

RT="${GS_RT_DIR:-/srv/projects/gs-code/selfhost-pure-gs/runtime}"
CFLAGS="-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident -I$RT"
LDFLAGS="-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000"

as --64 entry.s -o entry.o
as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o

gcc $CFLAGS -c gs_native_zero_cli.c -o gs_native_zero_cli.o
ld $LDFLAGS entry.o gs_native_zero_cli.o gs_rt_arena.o gs_rt_fs.o -o gs_native_zero_cli.elf
ld $LDFLAGS entry.o gs_native_zero_cli.o gs_rt_arena.o gs_rt_fs.o -o gs_native_zero_cli.elf.relink
cmp -s gs_native_zero_cli.elf gs_native_zero_cli.elf.relink
rm -f gs_native_zero_cli.elf.relink gs_native_zero_cli.o entry.o gs_rt_arena.o gs_rt_fs.o

interp=$(readelf -l gs_native_zero_cli.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_native_zero_cli.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_native_zero_cli.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_native_zero_cli.elf)
sha=$(sha256sum gs_native_zero_cli.elf | awk '{print $1}')
echo "BUILT gs_native_zero_cli.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum MANIFEST.md entry.s gs_native_zero_cli.c build.sh gs_native_zero_cli.elf > SHA256SUMS
sha256sum -c SHA256SUMS
