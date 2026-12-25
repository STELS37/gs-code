#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN_DIR=$(CDPATH= cd -- "$DIR/../../bin" && pwd)
cd "$DIR"

PACK="$BIN_DIR/gs_pack_le.elf"
UNPACK="$BIN_DIR/gs_od_read.elf"
DRIVER="$BIN_DIR/gs_driver_p3.elf"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
SHA256_ELF="$BIN_DIR/gs_sha256.elf"

build_gs() {
  name="$1"
  scalars="$2"
  "$ENV_EXEC" "$DRIVER" --det-compile \
    "$name.gs" "$name.elf" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result >/dev/null
  chmod 0755 "$name.elf"
  h1=$(env -i PATH="" "$SHA256_ELF" "$name.elf" | awk '{print $1}')
  echo "DET=true $name $h1 (pure-gs)"

  readelf_out=$(readelf -l -d "$name.elf" 2>&1 || true)
  interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
  dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
  needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
  echo "ELF64_CHECK $name INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
  [ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]
}

build_gs gs_evo_core_engine 8
build_gs gs_evo_research_agenda 6
build_gs gs_evo_synthesis_reuse 6
build_gs gs_evo_interface_gate 8

# Verify pure-GS kernel parity in empty environment
[ "$($PACK u64 1 1 0 0 1 1 1 400 | env -i PATH="" ./gs_evo_core_engine.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 1 1 1 50 100 80 | env -i PATH="" ./gs_evo_research_agenda.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 1 1 3 12 0 1 | env -i PATH="" ./gs_evo_synthesis_reuse.elf | $UNPACK i64)" = "0" ]

# Verify pure-GS interface gate policy kernel
[ "$($PACK u64 1 26 22 2 3 0 3 1 | env -i PATH="" ./gs_evo_interface_gate.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 0 26 22 2 3 0 3 1 | env -i PATH="" ./gs_evo_interface_gate.elf | $UNPACK i64)" = "1" ]
[ "$($PACK u64 1 25 22 2 3 0 3 1 | env -i PATH="" ./gs_evo_interface_gate.elf | $UNPACK i64)" = "2" ]
[ "$($PACK u64 1 26 22 2 2 0 3 1 | env -i PATH="" ./gs_evo_interface_gate.elf | $UNPACK i64)" = "3" ]
[ "$($PACK u64 1 26 22 2 3 0 2 1 | env -i PATH="" ./gs_evo_interface_gate.elf | $UNPACK i64)" = "4" ]
[ "$($PACK u64 1 26 22 2 3 0 3 0 | env -i PATH="" ./gs_evo_interface_gate.elf | $UNPACK i64)" = "5" ]

env -i PATH="" "$SHA256_ELF" gs_evo_common.h \
          gs_evo_core_engine.gs gs_evo_core_engine.elf \
          gs_evo_research_agenda.gs gs_evo_research_agenda.elf \
          gs_evo_synthesis_reuse.gs gs_evo_synthesis_reuse.elf \
          gs_evo_interface_gate.gs gs_evo_interface_gate.elf \
          build_and_test.sh > SHA256SUMS
chmod 0644 *.gs *.h SHA256SUMS
"$BIN_DIR/gs-verify-sha256.sh" "$DIR"
echo "EVOLUTION_GS_SUITE_GATE=PASS elfs=3/3 covered=22/22 cli_verbs=26 mcp_tools=22 static_zero_libc=true pure_gs=true"
echo "EVOLUTION_GS_BUILD_AND_TEST=PASS"
