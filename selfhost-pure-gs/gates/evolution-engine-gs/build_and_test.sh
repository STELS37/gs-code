#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../runtime" && pwd)
BIN_DIR=$(CDPATH= cd -- "$DIR/../../bin" && pwd)
cd "$DIR"

build_gs() {
  name="$1"
  scalars="$2"
  "$BIN_DIR/gs_env_exec.elf" "$BIN_DIR/gs_driver_p3.elf" --det-compile \
    "$name.gs" "$name.elf" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result >/dev/null
  chmod 0755 "$name.elf"
  h1=$(sha256sum "$name.elf" | awk '{print $1}')
  echo "DET=true $name $h1 (pure-gs)"

  readelf_out=$(readelf -l -d "$name.elf" 2>&1)
  interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
  dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
  needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
  echo "ELF64_CHECK $name INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
  [ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]
}

build_gs gs_evo_core_engine 8
build_gs gs_evo_research_agenda 6
build_gs gs_evo_synthesis_reuse 6

# Verify pure-GS kernel parity in empty environment
[ "$("$BIN_DIR/gs_pack_le.elf" u64 1 1 0 0 1 1 1 400 | env -i PATH="" ./gs_evo_core_engine.elf | "$BIN_DIR/gs_od_read.elf" i64)" = "0" ]
[ "$("$BIN_DIR/gs_pack_le.elf" u64 1 1 1 50 100 80 | env -i PATH="" ./gs_evo_research_agenda.elf | "$BIN_DIR/gs_od_read.elf" i64)" = "0" ]
[ "$("$BIN_DIR/gs_pack_le.elf" u64 1 1 3 12 0 1 | env -i PATH="" ./gs_evo_synthesis_reuse.elf | "$BIN_DIR/gs_od_read.elf" i64)" = "0" ]

# Build gs_evo_interface_gate.elf (reads sibling ELF headers & SHA256s)
for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
  as --64 "$RT_DIR/$mod.s" -o "$DIR/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
  gs_evo_interface_gate.c -o gs_evo_interface_gate.o
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  gs_evo_interface_gate.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o \
  -o gs_evo_interface_gate.elf
rm -f gs_evo_interface_gate.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o
chmod 0755 gs_evo_interface_gate.elf

env -i PATH="" ./gs_evo_interface_gate.elf --selftest
env -i PATH="" ./gs_evo_interface_gate.elf --gate "$DIR"

sha256sum gs_evo_common.h \
          gs_evo_core_engine.gs gs_evo_core_engine.elf \
          gs_evo_research_agenda.gs gs_evo_research_agenda.elf \
          gs_evo_synthesis_reuse.gs gs_evo_synthesis_reuse.elf \
          gs_evo_interface_gate.c gs_evo_interface_gate.elf \
          build_and_test.sh > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "EVOLUTION_GS_BUILD_AND_TEST=PASS"
