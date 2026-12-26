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
as --64 "$RT/gs_rt_crypto.s" -o gs_rt_crypto.o
as --64 "$RT/gs_rt_path.s" -o gs_rt_path.o
as --64 "$RT/gs_rt_kv.s" -o gs_rt_kv.o

gcc $CFLAGS -c gs_runtime_io_journal.c -o gs_runtime_io_journal.o
ld $LDFLAGS entry.o gs_runtime_io_journal.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o gs_rt_path.o gs_rt_kv.o -o gs_runtime_io_journal.elf
ld $LDFLAGS entry.o gs_runtime_io_journal.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o gs_rt_path.o gs_rt_kv.o -o gs_runtime_io_journal.elf.relink
cmp -s gs_runtime_io_journal.elf gs_runtime_io_journal.elf.relink
rm -f gs_runtime_io_journal.elf.relink gs_runtime_io_journal.o entry.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o gs_rt_path.o gs_rt_kv.o

interp=$(readelf -l gs_runtime_io_journal.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_runtime_io_journal.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_runtime_io_journal.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_runtime_io_journal.elf)
sha=$(sha256sum gs_runtime_io_journal.elf | awk '{print $1}')
echo "BUILT gs_runtime_io_journal.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum MANIFEST.md entry.s gs_runtime_io_journal.c build.sh gs_runtime_io_journal.elf > SHA256SUMS
sha256sum -c SHA256SUMS
