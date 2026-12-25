#!/bin/sh
# Build & verify reusable zero-libc pure-GS x86-64 Linux runtime modules.
# Zero Python, zero Node, zero libc.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$DIR"

# 1. Assemble all modules into reusable SysV AMD64 .o objects
for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json test_gs_rt; do
  as --64 "$mod.s" -o "$mod.o"
done

# 2. Link standalone static zero-libc test ELF64
ld -static --no-dynamic-linker -s \
  test_gs_rt.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o \
  -o test_gs_rt.elf
chmod 0755 test_gs_rt.elf

# 3. Verify zero-libc ELF64 invariants (INTERP=0, DYN_SEC=0, NEEDED=0)
readelf_out=$(readelf -l -d test_gs_rt.elf 2>&1)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

# 4. Run standalone test binary in empty environment
env -i PATH="" ./test_gs_rt.elf

# 5. Cleanup temporary test dir created by test_gs_rt.elf
rmdir /tmp/gs_rt_test_dir 2>/dev/null || true

# 6. Checksum all runtime artifacts
sha256sum \
  gs_rt_fs.s gs_rt_proc.s gs_rt_arena.s gs_rt_json.s \
  test_gs_rt.s build_and_test.sh MANIFEST.md \
  test_gs_rt.elf > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "GS_RT_BUILD_AND_TEST=PASS"
