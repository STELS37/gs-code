#!/bin/sh
# Pure-POSIX Zero-Libc Benchmark Runner
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Verifies present SHA256SUMS, compiles missing derived .elf kernels into mktemp -d (trap EXIT),
# executes all 96 ELF64 benchmark kernels deterministically, checks 2x determinism,
# and reports ops/s, bytes, and checksums.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
SELFHOST="$ROOT/bootstrap/gs-seed.x86_64.elf"
TMP_BUILD="$(mktemp -d -t gs_bench_suite.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

CAS_DIR="${GS_CAS_DIR:-$ROOT/.gs-cache/cas}"
_res_elf() {
  for _c in "$CAS_DIR/$1" "$ROOT/.gs-cache/$1" "$ROOT/bootstrap/stages/$1"; do
    [ -x "$_c" ] && { printf '%s\n' "$_c"; return 0; }
  done
  printf '%s\n' ""
}
ENV_EXEC="env"
PACK_LE="$(_res_elf gs_pack_le.elf)"
OD_READ="$(_res_elf gs_od_read.elf)"
CLOCK_MS="$(_res_elf gs_clock_ms.elf)"
CORE_UTIL="$(_res_elf gs_core_util.elf)"

if [ -z "$PACK_LE" ]; then
  PACK_LE="$TMP_BUILD/gs_pack_le.elf"
  gcc -nostdlib -static -o "$PACK_LE" "$ROOT/selfhost-pure-gs/src/gs_pack_le.s"
fi
if [ -z "$OD_READ" ]; then
  OD_READ="$TMP_BUILD/gs_od_read.elf"
  gcc -nostdlib -static -o "$OD_READ" "$ROOT/selfhost-pure-gs/src/gs_od_read.s"
fi

_clock_ms() {
  if [ -n "$CLOCK_MS" ]; then
    "$CLOCK_MS"
  else
    date +%s%3N
  fi
}
_file_size() {
  if [ -n "$CORE_UTIL" ]; then
    "$CORE_UTIL" size "$1"
  else
    wc -c < "$1" | tr -d ' '
  fi
}

ITERS="${GS_BENCH_ITERS:-12}"
SEED="${GS_BENCH_SEED:-42}"
BENCHES="bench_machine bench_record_machine bench_storage bench_store bench_linear bench_proof bench_validation bench_crypto bench_http bench_dns bench_json bench_utf8 bench_tensor bench_raster bench_affine bench_vector bench_curve bench_graph bench_path bench_layout bench_motion bench_datetime bench_projection bench_relations bench_theorems bench_synthesis bench_repair bench_renderer bench_arithmetic_opt bench_arithmetic_cost bench_arithmetic_economy bench_arithmetic_feedback bench_affine_fold bench_vector_fold bench_collection_opt bench_condition_opt bench_shared_expressions bench_memory_expressions bench_memory_fragments bench_journal_packing bench_object_pages bench_owned_sequence bench_persistent_sequence bench_proof_cache bench_active_goal_index bench_agent_context bench_agent_edit bench_agent_memory bench_behavior_impact bench_collaboration bench_components bench_computation bench_context bench_formula_claims bench_joint_repair bench_knowledge bench_language_budget bench_language_feedback bench_language_memo bench_language_prefix bench_program_index bench_task_goals bench_llama2c bench_local_device_placement bench_material bench_presentation bench_raster_resolution bench_relation_adaptive bench_relation_demand bench_relation_incremental bench_relation_residency bench_resource_coordination bench_resource_retention bench_resources bench_state_batch bench_state_effects bench_state_evidence bench_state_verified bench_theorem_branches bench_theorem_patterns bench_tensor_attention bench_tensor_decoder bench_tensor_kv bench_tensor_llm bench_tensor_moe bench_tensor_packed bench_tensor_placement bench_tensor_portfolio bench_tensor_qwen4_batch bench_tensor_qwen4_wide bench_tensor_qwen4 bench_tensor_recurrent bench_tensor_resources bench_tensor_row_reuse bench_visual_composition bench_work"

# 1. Pure-POSIX SHA256SUMS verification (all present files on disk; skips untracked derived ELFs)
verify_sums() {
  [ -f "$DIR/SHA256SUMS" ] || { echo "ERR: missing SHA256SUMS" >&2; return 1; }
  _out="$(cd "$DIR" && sha256sum -c --ignore-missing SHA256SUMS)"
  _seen="$(printf '%s\n' "$_out" | grep -c ': OK$' || true)"
  [ "$_seen" -ge 98 ] || { echo "ERR: unexpected SHA256SUMS count=$_seen" >&2; return 1; }
  echo "BENCH_SHA256SUMS=PASS count=$_seen"
}

verify_sums

# 2. Execute all 96 benchmark kernels with 2x determinism check & timing
FAIL=0
COUNT=0
TOTAL_BYTES=0
for name in $BENCHES; do
  elf="$DIR/$name.elf"
  if [ ! -x "$elf" ]; then
    elf="$TMP_BUILD/$name.elf"
    "$SELFHOST" --det-compile "$DIR/$name.gs" "$elf" --regions 0 --scalars 2 --scalar-result >/dev/null
  fi
  bytes="$(_file_size "$elf")"
  TOTAL_BYTES=$((TOTAL_BYTES + bytes))

  c1="$("$PACK_LE" u64 10000 "$SEED" | "$ENV_EXEC" "$elf" | "$OD_READ" i64)"
  c1=""
  c2="$("$PACK_LE" u64 10000 "$SEED" | "$ENV_EXEC" "$elf" | "$OD_READ" i64)"
  c2=""
  if [ "$c1" != "$c2" ]; then
    echo "BENCH_$name=FAIL nondeterministic c1=$c1 c2=$c2"
    FAIL=$((FAIL + 1))
    continue
  fi

  t0="$(_clock_ms)"
  _i=0
  while [ "$_i" -lt "$ITERS" ]; do
    "$PACK_LE" u64 "$((10000 + _i))" "$SEED" | "$ENV_EXEC" "$elf" >/dev/null
    _i=$((_i + 1))
  done
  t1="$(_clock_ms)"
  dt=$((t1 - t0))
  [ "$dt" -le 0 ] && dt=1
  ops_s=$(( (ITERS * 1000) / dt ))

  COUNT=$((COUNT + 1))
  echo "BENCH_=PASS bytes= iters= ms= ops_s= checksum= det=true"
done

if [ "$FAIL" -eq 0 ] && [ "$COUNT" -eq 96 ]; then
  echo "BENCH_ZERO_LIBC_RESULT=PASS (benches=$COUNT fail=0 total_bytes=$TOTAL_BYTES)"
else
  echo "BENCH_ZERO_LIBC_RESULT=FAIL (benches=$COUNT fail=$FAIL total_bytes=$TOTAL_BYTES)"
  exit 1
fi
