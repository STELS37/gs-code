#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../runtime" && pwd)
cd "$DIR"

# 1. Assemble runtime modules into local build dir (read-only on runtime/)
for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
  as --64 "$RT_DIR/$mod.s" -o "$DIR/$mod.o"
done

# 2. Compile freestanding zero-libc kernel (two-pass determinism check)
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
  gs_native_authoring_core.c -o gs_native_authoring_core.o

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  gs_native_authoring_core.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o \
  -o gs_native_authoring_core.elf

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  gs_native_authoring_core.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o \
  -o gs_native_authoring_core_b.elf

h1=$(sha256sum gs_native_authoring_core.elf | awk '{print $1}')
h2=$(sha256sum gs_native_authoring_core_b.elf | awk '{print $1}')
rm -f gs_native_authoring_core_b.elf gs_native_authoring_core.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o
if [ "$h1" != "$h2" ]; then
  echo "DET=false $h1 != $h2"
  exit 1
fi
echo "DET=true $h1"

chmod 0755 gs_native_authoring_core.elf

# 3. Verify zero-libc ELF64 invariants
readelf_out=$(readelf -l -d gs_native_authoring_core.elf 2>&1)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

# 4. Run built-in selftest in empty environment
env -i PATH="" ./gs_native_authoring_core.elf --selftest

# 5. Clean-room SHA256SUMS
sha256sum gs_native_authoring_core.c build_and_test.sh gs_native_authoring_core.elf > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "KERNEL_V2_BUILD_AND_TEST=PASS"
