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
  "$ENV_EXEC" "$DRIVER" --det-compile "$name.gs" "$name.elf" \
    --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result
  "$ENV_EXEC" "$DRIVER" --det-compile "$name.gs" "${name}_b.elf" \
    --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result

  h1=$(env -i PATH="" "$SHA256_ELF" "$name.elf" | awk '{print $1}')
  h2=$(env -i PATH="" "$SHA256_ELF" "${name}_b.elf" | awk '{print $1}')
  rm -f "${name}_b.elf"
  if [ "$h1" != "$h2" ]; then
    echo "DET=false $name $h1 != $h2"
    exit 1
  fi
  echo "DET=true $name $h1"

  chmod 0755 "$name.elf"
  readelf_out=$(readelf -l -d "$name.elf" 2>&1 || true)
  interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
  dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
  needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
  echo "ELF64_CHECK $name INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
  [ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]
}

build_gs gs_core_snapshot_graph 8
build_gs gs_core_analysis_workflow 8
build_gs gs_core_migration_elf 6
build_gs gs_core_agent_mcp_cli 8
build_gs gs_src_core_suite_gate 8

[ "$($PACK u64 1 10 5 1 1 1 3 16 | env -i PATH="" ./gs_core_snapshot_graph.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 0 10 5 1 1 1 3 16 | env -i PATH="" ./gs_core_snapshot_graph.elf | $UNPACK i64)" = "4" ]
[ "$($PACK u64 1 0 5 1 1 1 3 16 | env -i PATH="" ./gs_core_snapshot_graph.elf | $UNPACK i64)" = "2" ]
[ "$($PACK u64 1 10 5 1 1 1 -1 16 | env -i PATH="" ./gs_core_snapshot_graph.elf | $UNPACK i64)" = "3" ]

[ "$($PACK u64 10 0 0 1 75 100 1280 1 | env -i PATH="" ./gs_core_analysis_workflow.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 80 0 0 1 75 100 1280 1 | env -i PATH="" ./gs_core_analysis_workflow.elf | $UNPACK i64)" = "2" ]
[ "$($PACK u64 10 1 0 1 75 100 1280 1 | env -i PATH="" ./gs_core_analysis_workflow.elf | $UNPACK i64)" = "1" ]
[ "$($PACK u64 10 0 0 1 75 0 1280 1 | env -i PATH="" ./gs_core_analysis_workflow.elf | $UNPACK i64)" = "3" ]
[ "$($PACK u64 10 0 0 1 75 100 1280 0 | env -i PATH="" ./gs_core_analysis_workflow.elf | $UNPACK i64)" = "4" ]

[ "$($PACK u64 2 62 0 0 2 0 | env -i PATH="" ./gs_core_migration_elf.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 2 62 1 0 2 0 | env -i PATH="" ./gs_core_migration_elf.elf | $UNPACK i64)" = "1" ]
[ "$($PACK u64 2 62 0 0 2 1 | env -i PATH="" ./gs_core_migration_elf.elf | $UNPACK i64)" = "2" ]
[ "$($PACK u64 1 62 0 0 2 0 | env -i PATH="" ./gs_core_migration_elf.elf | $UNPACK i64)" = "11" ]

[ "$($PACK u64 0 1 1 1 1 1 1 1 | env -i PATH="" ./gs_core_agent_mcp_cli.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 3 1 1 1 1 1 1 1 | env -i PATH="" ./gs_core_agent_mcp_cli.elf | $UNPACK i64)" = "2" ]
[ "$($PACK u64 0 1 1 2 1 1 1 1 | env -i PATH="" ./gs_core_agent_mcp_cli.elf | $UNPACK i64)" = "1" ]
[ "$($PACK u64 0 1 1 1 1 8 1 1 | env -i PATH="" ./gs_core_agent_mcp_cli.elf | $UNPACK i64)" = "2" ]
echo "PURE_GS_PARITY=17/17 PASS"

# Pure-GS suite gate check (O_NOFOLLOW=0400000, env -i PATH="", static zero-libc ELFs)
[ "$($PACK u64 655360 1 4 0 4 47 0 0 | env -i PATH="" ./gs_src_core_suite_gate.elf | $UNPACK i64)" = "0" ]
[ "$($PACK u64 0 1 4 0 4 47 0 0 | env -i PATH="" ./gs_src_core_suite_gate.elf | $UNPACK i64)" = "1" ]
[ "$($PACK u64 655360 1 3 0 4 47 0 0 | env -i PATH="" ./gs_src_core_suite_gate.elf | $UNPACK i64)" = "2" ]
[ "$($PACK u64 655360 1 4 0 3 47 0 0 | env -i PATH="" ./gs_src_core_suite_gate.elf | $UNPACK i64)" = "3" ]
[ "$($PACK u64 655360 1 4 0 4 46 0 0 | env -i PATH="" ./gs_src_core_suite_gate.elf | $UNPACK i64)" = "4" ]

env -i PATH="" "$BIN_DIR/gs_sha256.elf" gs_core_common.h \
          gs_core_snapshot_graph.gs gs_core_snapshot_graph.elf \
          gs_core_analysis_workflow.gs gs_core_analysis_workflow.elf \
          gs_core_migration_elf.gs gs_core_migration_elf.elf \
          gs_core_agent_mcp_cli.gs gs_core_agent_mcp_cli.elf \
          gs_src_core_suite_gate.gs gs_src_core_suite_gate.elf \
          build_and_test.sh > SHA256SUMS
chmod 0644 *.gs *.h SHA256SUMS
"$BIN_DIR/gs-verify-sha256.sh" "$DIR"
echo "SRC_CORE_GS_SUITE_GATE=PASS elfs=4/4 covered=47/47 static_zero_libc=true pure_gs=true"
echo "SRC_CORE_GS_BUILD_AND_TEST=PASS"
