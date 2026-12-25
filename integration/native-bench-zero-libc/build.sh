#!/bin/sh
# Pure-GS Zero-Libc Benchmark Builder (0 Node, 0 Python, 0 libc, 0 C compiler)
# Compiles all 7 priority benchmark kernels via canonical scripts/gs-selfhost-compile.sh
# and writes deterministic SHA256SUMS.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
COMPILE="$ROOT/scripts/gs-selfhost-compile.sh"
BIN_DIR="$ROOT/selfhost-pure-gs/bin"
ELF_GUARD="$BIN_DIR/gs_elf64_guard.elf"
SHA256="$BIN_DIR/gs_sha256.elf"
CORE_UTIL="$BIN_DIR/gs_core_util.elf"
FS_OPS="$BIN_DIR/gs_fs_ops.elf"

BENCHES="bench_machine bench_record_machine bench_storage bench_store bench_linear bench_proof bench_validation bench_crypto bench_http bench_dns bench_json bench_utf8 bench_tensor bench_raster bench_affine bench_vector bench_curve bench_graph bench_path bench_layout bench_motion bench_datetime bench_projection bench_relations bench_theorems bench_synthesis bench_repair bench_renderer bench_arithmetic_opt bench_arithmetic_cost bench_arithmetic_economy bench_arithmetic_feedback bench_affine_fold bench_vector_fold bench_collection_opt bench_condition_opt bench_shared_expressions bench_memory_expressions bench_memory_fragments bench_journal_packing bench_object_pages bench_owned_sequence bench_persistent_sequence bench_proof_cache bench_active_goal_index bench_agent_context bench_agent_edit bench_agent_memory bench_behavior_impact bench_collaboration bench_components bench_computation bench_context bench_formula_claims bench_joint_repair bench_knowledge bench_language_budget bench_language_feedback bench_language_memo bench_language_prefix bench_program_index bench_task_goals bench_llama2c bench_local_device_placement bench_material bench_presentation bench_raster_resolution bench_relation_adaptive bench_relation_demand bench_relation_incremental bench_relation_residency bench_resource_coordination bench_resource_retention bench_resources bench_state_batch bench_state_effects bench_state_evidence bench_state_verified bench_theorem_branches bench_theorem_patterns bench_tensor_attention bench_tensor_decoder bench_tensor_kv bench_tensor_llm bench_tensor_moe bench_tensor_packed bench_tensor_placement bench_tensor_portfolio bench_tensor_qwen4_batch bench_tensor_qwen4_wide bench_tensor_qwen4 bench_tensor_recurrent bench_tensor_resources bench_tensor_row_reuse bench_visual_composition bench_work"

cd "$DIR"
: > "$DIR/SHA256SUMS"

for name in $BENCHES; do
  src="$DIR/$name.gs"
  out="$DIR/$name.elf"
  "$COMPILE" "$src" "$out" --ordinal -1 --regions 0 --scalars 2 --scalar-result
  "$FS_OPS" chmod 755 "$out"
  sz="$("$CORE_UTIL" size "$out")"
  sh_src="$("$SHA256" "$src")"
  sh_src="${sh_src%% *}"
  sh_out="$("$SHA256" "$out")"
  sh_out="${sh_out%% *}"
  echo "BUILT $name.elf bytes=$sz sha256=$sh_out"
  printf '%s  %s.gs\n' "$sh_src" "$name" >> "$DIR/SHA256SUMS"
  printf '%s  %s.elf\n' "$sh_out" "$name" >> "$DIR/SHA256SUMS"
done

for f in build.sh run.sh manifest.tsv; do
  sh_f="$("$SHA256" "$DIR/$f")"
  sh_f="${sh_f%% *}"
  printf '%s  %s\n' "$sh_f" "$f" >> "$DIR/SHA256SUMS"
done

echo "BENCH_ZERO_LIBC_BUILD_OK benches=96"
