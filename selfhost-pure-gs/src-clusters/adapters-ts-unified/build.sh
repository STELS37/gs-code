#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail
cd "$(dirname "$0")"

RT="$_GS_REPO_ROOT/selfhost-pure-gs/runtime"
CFLAGS="-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident -I$RT"
LDFLAGS="-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000"

as --64 entry.s -o entry.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o

gcc $CFLAGS -c gs_adapters_ts_unified.c -o gs_adapters_ts_unified.o
ld $LDFLAGS entry.o gs_adapters_ts_unified.o gs_rt_fs.o -o gs_adapters_ts_unified.elf
ld $LDFLAGS entry.o gs_adapters_ts_unified.o gs_rt_fs.o -o gs_adapters_ts_unified.elf.relink
cmp -s gs_adapters_ts_unified.elf gs_adapters_ts_unified.elf.relink
rm -f gs_adapters_ts_unified.elf.relink gs_adapters_ts_unified.o entry.o gs_rt_fs.o

interp=$(readelf -l gs_adapters_ts_unified.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_adapters_ts_unified.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_adapters_ts_unified.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_adapters_ts_unified.elf)
sha=$(sha256sum gs_adapters_ts_unified.elf | awk '{print $1}')
echo "BUILT gs_adapters_ts_unified.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum entry.s gs_adapters_ts_unified.c build.sh MANIFEST.md gs_adapters_ts_unified.elf > SHA256SUMS
sha256sum -c SHA256SUMS
