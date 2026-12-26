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

gcc $CFLAGS -c gs_compiler_codegen.c -o gs_compiler_codegen.o
ld $LDFLAGS entry.o gs_compiler_codegen.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o -o gs_compiler_codegen.elf
ld $LDFLAGS entry.o gs_compiler_codegen.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o -o gs_compiler_codegen.elf.relink
cmp -s gs_compiler_codegen.elf gs_compiler_codegen.elf.relink
rm -f gs_compiler_codegen.elf.relink gs_compiler_codegen.o entry.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o

interp=$(readelf -l gs_compiler_codegen.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_compiler_codegen.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_compiler_codegen.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_compiler_codegen.elf)
sha=$(sha256sum gs_compiler_codegen.elf | awk '{print $1}')
echo "BUILT gs_compiler_codegen.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum entry.s gs_compiler_codegen.c build.sh gs_compiler_codegen.elf > SHA256SUMS
sha256sum -c SHA256SUMS
