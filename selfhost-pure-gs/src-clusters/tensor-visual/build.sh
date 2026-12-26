#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail
cd "$(dirname "$0")"

RT="$_GS_REPO_ROOT/selfhost-pure-gs/runtime"
CFLAGS="-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident -I$RT"
LDFLAGS="-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000"

as --64 entry.s -o entry.o
as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_crypto.s" -o gs_rt_crypto.o

gcc $CFLAGS -c gs_tensor_visual_core.c -o gs_tensor_visual_core.o
ld $LDFLAGS entry.o gs_tensor_visual_core.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o -o gs_tensor_visual_core.elf
ld $LDFLAGS entry.o gs_tensor_visual_core.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o -o gs_tensor_visual_core.elf.relink
cmp -s gs_tensor_visual_core.elf gs_tensor_visual_core.elf.relink
rm -f gs_tensor_visual_core.elf.relink gs_tensor_visual_core.o entry.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o

interp=$(readelf -l gs_tensor_visual_core.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_tensor_visual_core.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_tensor_visual_core.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_tensor_visual_core.elf)
sha=$(sha256sum gs_tensor_visual_core.elf | awk '{print $1}')
echo "BUILT gs_tensor_visual_core.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum entry.s gs_tensor_visual_core.c build.sh gs_tensor_visual_core.elf > SHA256SUMS
sha256sum -c SHA256SUMS
