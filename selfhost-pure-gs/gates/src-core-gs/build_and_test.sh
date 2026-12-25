#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN_DIR=$(CDPATH= cd -- "$DIR/../../bin" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../runtime" && pwd)
cd "$DIR"

PACK="$BIN_DIR/gs_pack_le.elf"
UNPACK="$BIN_DIR/gs_od_read.elf"
DRIVER="$BIN_DIR/gs_driver_p3.elf"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"

build_gs() {
  name="$1"
  scalars="$2"
  "$ENV_EXEC" "$DRIVER" --det-compile "$name.gs" "$name.elf" \
    --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result
  "$ENV_EXEC" "$DRIVER" --det-compile "$name.gs" "${name}_b.elf" \
    --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result

  h1=$(sha256sum "$name.elf" | awk '{print $1}')
  h2=$(sha256sum "${name}_b.elf" | awk '{print $1}')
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

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
  as --64 "$RT_DIR/$mod.s" -o "$DIR/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
  gs_src_core_suite_gate.c -o gs_src_core_suite_gate.o
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  gs_src_core_suite_gate.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o \
  -o gs_src_core_suite_gate.elf
rm -f gs_src_core_suite_gate.o gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o
chmod 0755 gs_src_core_suite_gate.elf

readelf_out=$(readelf -l -d gs_src_core_suite_gate.elf 2>&1 || true)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK gs_src_core_suite_gate INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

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

chmod 0644 *.gs *.c *.h

env -i PATH="" ./gs_src_core_suite_gate.elf --gate "$DIR"

sha256sum gs_core_common.h \
          gs_core_snapshot_graph.gs gs_core_snapshot_graph.elf \
          gs_core_analysis_workflow.gs gs_core_analysis_workflow.elf \
          gs_core_migration_elf.gs gs_core_migration_elf.elf \
          gs_core_agent_mcp_cli.gs gs_core_agent_mcp_cli.elf \
          gs_src_core_suite_gate.c gs_src_core_suite_gate.elf \
          build_and_test.sh > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "SRC_CORE_GS_BUILD_AND_TEST=PASS"
