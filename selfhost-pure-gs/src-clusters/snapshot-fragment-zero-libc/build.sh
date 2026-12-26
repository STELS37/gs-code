#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail
cd "$(dirname "$0")"

RT="$_GS_REPO_ROOT/selfhost-pure-gs/runtime"
CFLAGS="-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident -I$RT"
LDFLAGS="-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000"

as --64 entry.s -o entry.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o

gcc $CFLAGS -c gs_snapshot_fragment.c -o gs_snapshot_fragment.o
ld $LDFLAGS entry.o gs_snapshot_fragment.o gs_rt_fs.o -o gs_snapshot_fragment.elf
ld $LDFLAGS entry.o gs_snapshot_fragment.o gs_rt_fs.o -o gs_snapshot_fragment.elf.relink
cmp -s gs_snapshot_fragment.elf gs_snapshot_fragment.elf.relink
rm -f gs_snapshot_fragment.elf.relink gs_snapshot_fragment.o entry.o gs_rt_fs.o

interp=$(readelf -l gs_snapshot_fragment.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_snapshot_fragment.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_snapshot_fragment.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_snapshot_fragment.elf)
sha=$(sha256sum gs_snapshot_fragment.elf | awk '{print $1}')
echo "BUILT gs_snapshot_fragment.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum entry.s gs_snapshot_fragment.c build.sh MANIFEST.md gs_snapshot_fragment.elf > SHA256SUMS
sha256sum -c SHA256SUMS
