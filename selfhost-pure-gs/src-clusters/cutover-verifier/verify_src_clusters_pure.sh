#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail

REPO_ROOT="${1:-$_GS_REPO_ROOT}"
CV="$REPO_ROOT/selfhost-pure-gs/src-clusters/cutover-verifier"
SC="$REPO_ROOT/selfhost-pure-gs/src-clusters"
ELFS=(
  "$SC/runtime-io-journal/gs_runtime_io_journal_pure.elf"
  "$SC/lang-proof-records/gs_lang_proof_records_pure.elf"
  "$SC/compiler-codegen/gs_compiler_codegen_pure.elf"
  "$SC/tensor-visual/gs_tensor_visual_rt.elf"
  "$SC/adapters-ts-unified/gs_adapters_ts_unified_pure.elf"
)

env -i PATH="" "$CV/gs_src_retire_check.elf" --verify "$REPO_ROOT" "$CV/src_mjs_cutover_map.tsv"
env -i PATH="" "$CV/gs_src_clusters_pure_master_gate.elf" --selftest < <(printf '\0\0\0\0\0\0\0\0')
env -i PATH="" "$CV/gs_src_clusters_pure_master_gate.elf" "${ELFS[@]}" < <(printf '\0\0\0\0\0\0\0\0')
env -i PATH="" "$CV/gs_src_clusters_footprint_gate.elf" --selftest < <(printf '\0\0\0\0\0\0\0\0')
env -i PATH="" "$CV/gs_src_clusters_footprint_gate.elf" "${ELFS[@]}" < <(printf '\0\0\0\0\0\0\0\0')
(cd "$CV" && sha256sum -c SHA256SUMS >/dev/null)
echo "SRC_CLUSTERS_PURE_VERIFY_ALL=PASS checks=6/6 env=empty"
