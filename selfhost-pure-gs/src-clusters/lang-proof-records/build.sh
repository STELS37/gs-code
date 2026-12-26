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
as --64 "$RT/gs_rt_json.s" -o gs_rt_json.o
as --64 "$RT/gs_rt_path.s" -o gs_rt_path.o

gcc $CFLAGS -c gs_lang_proof_records.c -o gs_lang_proof_records.o
ld $LDFLAGS entry.o gs_lang_proof_records.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o gs_rt_json.o gs_rt_path.o -o gs_lang_proof_records.elf
ld $LDFLAGS entry.o gs_lang_proof_records.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o gs_rt_json.o gs_rt_path.o -o gs_lang_proof_records.elf.relink
cmp -s gs_lang_proof_records.elf gs_lang_proof_records.elf.relink
rm -f gs_lang_proof_records.elf.relink gs_lang_proof_records.o entry.o gs_rt_arena.o gs_rt_fs.o gs_rt_crypto.o gs_rt_json.o gs_rt_path.o

interp=$(readelf -l gs_lang_proof_records.elf | grep -c "INTERP" || true)
dyn=$(readelf -S gs_lang_proof_records.elf | grep -c "DYNAMIC" || true)
needed=$(readelf -d gs_lang_proof_records.elf 2>/dev/null | grep -c "NEEDED" || true)
sz=$(stat -c%s gs_lang_proof_records.elf)
sha=$(sha256sum gs_lang_proof_records.elf | awk '{print $1}')
echo "BUILT gs_lang_proof_records.elf size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed DET=true sha256=$sha"
test "$interp" -eq 0
test "$dyn" -eq 0
test "$needed" -eq 0

sha256sum MANIFEST.md entry.s gs_lang_proof_records.c build.sh gs_lang_proof_records.elf > SHA256SUMS
sha256sum -c SHA256SUMS
