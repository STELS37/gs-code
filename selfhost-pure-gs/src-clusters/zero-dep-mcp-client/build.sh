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

gcc $CFLAGS -c gs_zero_dep_mcp_client.c -o gs_zero_dep_mcp_client.o
ld $LDFLAGS entry.o gs_zero_dep_mcp_client.o gs_rt_arena.o gs_rt_fs.o -o gs_zero_dep_mcp_client.elf
ld $LDFLAGS entry.o gs_zero_dep_mcp_client.o gs_rt_arena.o gs_rt_fs.o -o gs_zero_dep_mcp_client.elf.relink
cmp -s gs_zero_dep_mcp_client.elf gs_zero_dep_mcp_client.elf.relink
rm -f gs_zero_dep_mcp_client.elf.relink gs_zero_dep_mcp_client.o entry.o gs_rt_arena.o gs_rt_fs.o

interp=$(readelf -l gs_zero_dep_mcp_client.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_zero_dep_mcp_client.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_zero_dep_mcp_client.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_zero_dep_mcp_client.elf)
sha=$(sha256sum gs_zero_dep_mcp_client.elf | awk '{print $1}')
echo "BUILT gs_zero_dep_mcp_client.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum MANIFEST.md entry.s gs_zero_dep_mcp_client.c build.sh gs_zero_dep_mcp_client.elf > SHA256SUMS
sha256sum -c SHA256SUMS
