#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../runtime" && pwd)
cd "$DIR"

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
  as --64 "$RT_DIR/$mod.s" -o "$DIR/$mod.o"
done

build_one() {
  name="$1"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
    "$name.c" -o "$name.o"

  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$name.o" gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o \
    -o "$name.elf"

  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$name.o" gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o \
    -o "${name}_b.elf"

  h1=$(sha256sum "$name.elf" | awk '{print $1}')
  h2=$(sha256sum "${name}_b.elf" | awk '{print $1}')
  rm -f "${name}_b.elf" "$name.o"
  if [ "$h1" != "$h2" ]; then
    echo "DET=false $name $h1 != $h2"
    exit 1
  fi
  echo "DET=true $name $h1"

  chmod 0755 "$name.elf"

  readelf_out=$(readelf -l -d "$name.elf" 2>&1)
  interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
  dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
  needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
  echo "ELF64_CHECK $name INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
  [ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

  env -i PATH="" "./$name.elf" --selftest
}

build_one gs_evo_core_engine
build_one gs_evo_research_agenda
build_one gs_evo_synthesis_reuse
build_one gs_evo_interface_gate

rm -f gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o

env -i PATH="" ./gs_evo_interface_gate.elf --gate "$DIR"

sha256sum gs_evo_common.h \
          gs_evo_core_engine.c gs_evo_core_engine.elf \
          gs_evo_research_agenda.c gs_evo_research_agenda.elf \
          gs_evo_synthesis_reuse.c gs_evo_synthesis_reuse.elf \
          gs_evo_interface_gate.c gs_evo_interface_gate.elf \
          build_and_test.sh > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "EVOLUTION_GS_BUILD_AND_TEST=PASS"
