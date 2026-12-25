#!/bin/sh
# Build & verify reusable zero-libc pure-GS x86-64 Linux runtime modules (Phase 1..19)
# and standalone gs_doctor.elf + gs_http_probe.elf. Zero Python, zero Node, zero libc.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
cd "$DIR"

# 1. Assemble all modules into reusable SysV AMD64 .o objects
for mod in \
  gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_net gs_rt_crypto gs_rt_http gs_rt_time gs_rt_path gs_rt_io gs_rt_str gs_rt_kv gs_rt_id gs_rt_utf8 gs_rt_p18 gs_rt_p19 \
  test_gs_rt test_gs_rt_p2 test_gs_rt_p3 gs_doctor gs_http_probe; do
  as --64 "$mod.s" -o "$mod.o"
done

# 2. Link standalone static zero-libc ELF64 binaries
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
  gs_driver_p3.c -o gs_driver_p3.o
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p4_selftest.gs test_gs_rt_p4.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p6_selftest.gs test_gs_rt_p6.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p7_selftest.gs test_gs_rt_p7.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p8_selftest.gs test_gs_rt_p8.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p9_selftest.gs test_gs_rt_p9.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p10_selftest.gs test_gs_rt_p10.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p11_selftest.gs test_gs_rt_p11.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p12_selftest.gs test_gs_rt_p12.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p13_selftest.gs test_gs_rt_p13.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p14_selftest.gs test_gs_rt_p14.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p15_selftest.gs test_gs_rt_p15.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p16_selftest.gs test_gs_rt_p16.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p17_selftest.gs test_gs_rt_p17.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p18_selftest.gs test_gs_rt_p18.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
../bin/gs_env_exec.elf ../bin/gs_driver_p3.elf --det-compile ../src/gs_rt_p19_selftest.gs test_gs_rt_p19.elf --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
  gs_doctor.c -o gs_doctor.o
ld -static --no-dynamic-linker -s \
  test_gs_rt.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o \
  -o test_gs_rt.elf
ld -static --no-dynamic-linker -s \
  test_gs_rt_p2.o gs_rt_net.o gs_rt_crypto.o gs_rt_proc.o gs_rt_fs.o gs_rt_arena.o \
  -o test_gs_rt_p2.elf
ld -static --no-dynamic-linker -s \
  test_gs_rt_p3.o gs_rt_http.o gs_rt_net.o gs_rt_proc.o gs_rt_fs.o gs_rt_arena.o \
  -o test_gs_rt_p3.elf
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  gs_doctor.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o \
  -o gs_doctor.elf
ld -static --no-dynamic-linker -s \
  gs_http_probe.o gs_rt_http.o gs_rt_net.o gs_rt_crypto.o gs_rt_proc.o gs_rt_fs.o gs_rt_arena.o gs_rt_json.o \
  -o gs_http_probe.elf
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  gs_driver_p3.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o \
  -o gs_driver_p3.elf
chmod 0755 test_gs_rt.elf test_gs_rt_p2.elf test_gs_rt_p3.elf test_gs_rt_p4.elf test_gs_rt_p6.elf test_gs_rt_p7.elf test_gs_rt_p8.elf test_gs_rt_p9.elf test_gs_rt_p10.elf test_gs_rt_p11.elf test_gs_rt_p12.elf test_gs_rt_p13.elf test_gs_rt_p14.elf test_gs_rt_p15.elf test_gs_rt_p16.elf test_gs_rt_p17.elf test_gs_rt_p18.elf test_gs_rt_p19.elf gs_doctor.elf gs_http_probe.elf gs_driver_p3.elf

# 3. Verify zero-libc ELF64 invariants (INTERP=0, DYN_SEC=0, NEEDED=0) on every binary
for bin in test_gs_rt.elf test_gs_rt_p2.elf test_gs_rt_p3.elf test_gs_rt_p4.elf test_gs_rt_p6.elf test_gs_rt_p7.elf test_gs_rt_p8.elf test_gs_rt_p9.elf test_gs_rt_p10.elf test_gs_rt_p11.elf test_gs_rt_p12.elf test_gs_rt_p13.elf test_gs_rt_p14.elf test_gs_rt_p15.elf test_gs_rt_p16.elf test_gs_rt_p17.elf test_gs_rt_p18.elf test_gs_rt_p19.elf gs_doctor.elf gs_http_probe.elf gs_driver_p3.elf; do
  readelf_out=$(readelf -l -d "$bin" 2>&1)
  interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
  dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
  needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
  echo "ELF64_CHECK $bin INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
  [ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]
done

# 4. Run standalone test suites in empty environment
env -i PATH="" ./test_gs_rt.elf
env -i PATH="" ./test_gs_rt_p2.elf
env -i PATH="" ./test_gs_rt_p3.elf
[ "$(../bin/gs_pack_le.elf u64 13 5 3 5 1234 0 1 1 | env -i PATH="" ./test_gs_rt_p4.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 0 0 18446744073709551576 0 1234 0 1 1 | env -i PATH="" ./test_gs_rt_p4.elf | ../bin/gs_od_read.elf i64)" = "2" ]
[ "$(../bin/gs_pack_le.elf u64 1 4 28 32 1 3 12345 0 | env -i PATH="" ./test_gs_rt_p6.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1 4 4097 32 1 3 12345 0 | env -i PATH="" ./test_gs_rt_p6.elf | ../bin/gs_od_read.elf i64)" = "5" ]
[ "$(../bin/gs_pack_le.elf u64 1 1 11 256 0 19 1 0 | env -i PATH="" ./test_gs_rt_p7.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1 1 5 4 0 19 1 0 | env -i PATH="" ./test_gs_rt_p7.elf | ../bin/gs_od_read.elf i64)" = "5" ]
[ "$(../bin/gs_pack_le.elf u64 1 26 256 1 1 1 0 4 | env -i PATH="" ./test_gs_rt_p8.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1 26 256 1 1 1 0 35 | env -i PATH="" ./test_gs_rt_p8.elf | ../bin/gs_od_read.elf i64)" = "3" ]
[ "$(../bin/gs_pack_le.elf u64 6 512 3 11 8 0 -1 512 | env -i PATH="" ./test_gs_rt_p9.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 6 512 3 11 8 1 -1 512 | env -i PATH="" ./test_gs_rt_p9.elf | ../bin/gs_od_read.elf i64)" = "1" ]
[ "$(../bin/gs_pack_le.elf u64 2000 2 29 12 34 56 32 0 | env -i PATH="" ./test_gs_rt_p10.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1900 2 29 0 0 0 32 0 | env -i PATH="" ./test_gs_rt_p10.elf | ../bin/gs_od_read.elf i64)" = "1" ]
[ "$(../bin/gs_pack_le.elf u64 8 11 0 0 0 128 0 0 | env -i PATH="" ./test_gs_rt_p11.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 4 6 0 1 0 128 0 0 | env -i PATH="" ./test_gs_rt_p11.elf | ../bin/gs_od_read.elf i64)" = "1" ]
[ "$(../bin/gs_pack_le.elf u64 1 1 18 64 384 1 3 3 | env -i PATH="" ./test_gs_rt_p12.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1 1 22 10 384 1 3 3 | env -i PATH="" ./test_gs_rt_p12.elf | ../bin/gs_od_read.elf i64)" = "5" ]
[ "$(../bin/gs_pack_le.elf u64 13 1 2 17 0 0 0 0 | env -i PATH="" ./test_gs_rt_p13.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 5 0 0 128 1 0 0 0 | env -i PATH="" ./test_gs_rt_p13.elf | ../bin/gs_od_read.elf i64)" = "1" ]
[ "$(../bin/gs_pack_le.elf u64 1 4 4 64 64 8 0 6 | env -i PATH="" ./test_gs_rt_p14.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1 4 4 64 64 5 0 64 | env -i PATH="" ./test_gs_rt_p14.elf | ../bin/gs_od_read.elf i64)" = "1" ]
[ "$(../bin/gs_pack_le.elf u64 8 36 1 36 10 66 1 2 | env -i PATH="" ./test_gs_rt_p15.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 8 36 1 36 256 0 0 1 | env -i PATH="" ./test_gs_rt_p15.elf | ../bin/gs_od_read.elf i64)" = "1" ]
[ "$(../bin/gs_pack_le.elf u64 2024 2 29 23 59 59 20 1 | env -i PATH="" ./test_gs_rt_p16.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1900 2 29 0 0 0 20 1 | env -i PATH="" ./test_gs_rt_p16.elf | ../bin/gs_od_read.elf i64)" = "1" ]
[ "$(../bin/gs_pack_le.elf u64 128512 4 0 0 1 2 3 2 | env -i PATH="" ./test_gs_rt_p17.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 65 1 0 0 2 0 0 1 | env -i PATH="" ./test_gs_rt_p17.elf | ../bin/gs_od_read.elf i64)" = "2" ]
[ "$(../bin/gs_pack_le.elf u64 1 0 1 5 0 2 0 64 | env -i PATH="" ./test_gs_rt_p18.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1 0 1 5 0 2 0 4 | env -i PATH="" ./test_gs_rt_p18.elf | ../bin/gs_od_read.elf i64)" = "5" ]
[ "$(../bin/gs_pack_le.elf u64 17 40 8 1 1 0 5 64 | env -i PATH="" ./test_gs_rt_p19.elf | ../bin/gs_od_read.elf i64)" = "0" ]
[ "$(../bin/gs_pack_le.elf u64 1 1 0 1 1 0 7 4 | env -i PATH="" ./test_gs_rt_p19.elf | ../bin/gs_od_read.elf i64)" = "5" ]

# 5. Run standalone gs_doctor.elf (text + strict JSON) and gs_driver_p3.elf against repo root
(cd "$REPO_ROOT" && env -i PATH="" "$DIR/gs_doctor.elf")
(cd "$REPO_ROOT" && env -i PATH="" "$DIR/gs_doctor.elf" --json)
(cd "$REPO_ROOT" && env -i PATH="" "$DIR/gs_driver_p3.elf" --verify-stack --json)
(cd "$REPO_ROOT" && env -i PATH="" "$DIR/gs_driver_p3.elf" --fixed-point --json)

# 6. Cleanup temporary test dir created by test_gs_rt.elf
rmdir /tmp/gs_rt_test_dir 2>/dev/null || true

# 7. Checksum all runtime artifacts
sha256sum \
  gs_rt_fs.s gs_rt_proc.s gs_rt_arena.s gs_rt_json.s gs_rt_net.s gs_rt_crypto.s gs_rt_http.s gs_rt_time.s gs_rt_path.s gs_rt_io.s gs_rt_str.s gs_rt_kv.s gs_rt_id.s gs_rt_utf8.s gs_rt_p18.s gs_rt_p19.s \
  test_gs_rt.s test_gs_rt_p2.s test_gs_rt_p3.s ../src/gs_rt_p4_selftest.gs ../src/gs_rt_p6_selftest.gs ../src/gs_rt_p7_selftest.gs ../src/gs_rt_p8_selftest.gs ../src/gs_rt_p9_selftest.gs ../src/gs_rt_p10_selftest.gs ../src/gs_rt_p11_selftest.gs ../src/gs_rt_p12_selftest.gs ../src/gs_rt_p13_selftest.gs ../src/gs_rt_p14_selftest.gs ../src/gs_rt_p15_selftest.gs ../src/gs_rt_p16_selftest.gs ../src/gs_rt_p17_selftest.gs ../src/gs_rt_p18_selftest.gs ../src/gs_rt_p19_selftest.gs gs_doctor.s gs_doctor.c gs_http_probe.s gs_driver_p3.c \
  build_and_test.sh MANIFEST.md \
  test_gs_rt.elf test_gs_rt_p2.elf test_gs_rt_p3.elf test_gs_rt_p4.elf test_gs_rt_p6.elf test_gs_rt_p7.elf test_gs_rt_p8.elf test_gs_rt_p9.elf test_gs_rt_p10.elf test_gs_rt_p11.elf test_gs_rt_p12.elf test_gs_rt_p13.elf test_gs_rt_p14.elf test_gs_rt_p15.elf test_gs_rt_p16.elf test_gs_rt_p17.elf test_gs_rt_p18.elf test_gs_rt_p19.elf gs_doctor.elf gs_http_probe.elf gs_driver_p3.elf > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "GS_RT_BUILD_AND_TEST=PASS"
