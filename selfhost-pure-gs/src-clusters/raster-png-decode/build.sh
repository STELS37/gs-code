#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail
cd "$(dirname "$0")"

RT="${GS_RT_DIR:-$_GS_REPO_ROOT/selfhost-pure-gs/runtime}"
CFLAGS="-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident -I$RT"
LDFLAGS="-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000"

as --64 entry.s -o entry.o
as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o

gcc $CFLAGS -c gs_raster_png_decode.c -o gs_raster_png_decode.o
ld $LDFLAGS entry.o gs_raster_png_decode.o gs_rt_arena.o gs_rt_fs.o -o gs_raster_png_decode.elf
ld $LDFLAGS entry.o gs_raster_png_decode.o gs_rt_arena.o gs_rt_fs.o -o gs_raster_png_decode.elf.relink
cmp -s gs_raster_png_decode.elf gs_raster_png_decode.elf.relink
rm -f gs_raster_png_decode.elf.relink gs_raster_png_decode.o entry.o gs_rt_arena.o gs_rt_fs.o

interp=$(readelf -l gs_raster_png_decode.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_raster_png_decode.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_raster_png_decode.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_raster_png_decode.elf)
sha=$(sha256sum gs_raster_png_decode.elf | awk '{print $1}')
echo "BUILT gs_raster_png_decode.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum MANIFEST.md entry.s gs_raster_png_decode.c build.sh gs_raster_png_decode.elf > SHA256SUMS
sha256sum -c SHA256SUMS
