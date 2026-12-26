#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail
cd "$(dirname "$0")"

RT="$_GS_REPO_ROOT/selfhost-pure-gs/runtime"
CFLAGS="-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident -I$RT"
LDFLAGS="-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000"

as --64 entry.s -o entry.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o

gcc $CFLAGS -c gs_docs_bridge.c -o gs_docs_bridge.o
ld $LDFLAGS entry.o gs_docs_bridge.o gs_rt_fs.o -o gs_docs_bridge.elf
ld $LDFLAGS entry.o gs_docs_bridge.o gs_rt_fs.o -o gs_docs_bridge.elf.relink
cmp -s gs_docs_bridge.elf gs_docs_bridge.elf.relink
rm -f gs_docs_bridge.elf.relink gs_docs_bridge.o entry.o gs_rt_fs.o

interp=$(readelf -l gs_docs_bridge.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_docs_bridge.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_docs_bridge.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_docs_bridge.elf)
sha=$(sha256sum gs_docs_bridge.elf | awk '{print $1}')
echo "BUILT gs_docs_bridge.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum entry.s gs_docs_bridge.c build.sh MANIFEST.md gs_docs_bridge.elf > SHA256SUMS
sha256sum -c SHA256SUMS
