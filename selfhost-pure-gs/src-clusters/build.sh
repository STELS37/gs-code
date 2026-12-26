#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
set -euo pipefail
cd "$(dirname "$0")"

RT="${GS_RT_DIR:-$_GS_REPO_ROOT/selfhost-pure-gs/runtime}"
GATES="${GS_GATES_DIR:-$_GS_REPO_ROOT/selfhost-pure-gs/gates}"
CFLAGS="-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident -I$RT -I$GATES"
LDFLAGS="-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000"

as --64 entry.s -o entry.o
as --64 "$RT/gs_rt_arena.s" -o gs_rt_arena.o
as --64 "$RT/gs_rt_fs.s" -o gs_rt_fs.o
as --64 "$RT/gs_rt_crypto.s" -o gs_rt_crypto.o

gcc $CFLAGS -c gs_src_clusters_gate.c -o gs_src_clusters_gate.o
ld $LDFLAGS entry.o gs_src_clusters_gate.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o -o gs_src_clusters_gate.elf
ld $LDFLAGS entry.o gs_src_clusters_gate.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o -o gs_src_clusters_gate.elf.relink
cmp -s gs_src_clusters_gate.elf gs_src_clusters_gate.elf.relink
rm -f gs_src_clusters_gate.elf.relink gs_src_clusters_gate.o entry.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o

interp=$(readelf -l gs_src_clusters_gate.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_src_clusters_gate.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_src_clusters_gate.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_src_clusters_gate.elf)
sha=$(sha256sum gs_src_clusters_gate.elf | awk '{print $1}')
echo "BUILT gs_src_clusters_gate.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum entry.s gs_src_clusters_gate.c build.sh gs_src_clusters_gate.elf > SHA256SUMS
sha256sum -c SHA256SUMS
