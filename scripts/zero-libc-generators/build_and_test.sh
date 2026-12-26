#!/bin/sh
# Deterministic zero-libc build & verification for zero-libc-generators suite:
#   gs_audit_zero_deps.elf, gs_verify_zero_deps.elf, gs_verify_release_gate.elf,
#   gs_verify_selfhost_smoke.elf, gs_verify_unicode_nfc.elf, gs_pure_compile.elf,
#   gs_audit_all_bins.elf, gs_verify_all_sha256sums.elf, gs_verify_git_hygiene.elf,
#   gs_verify_examples_manifests.elf, gs_verify_pkg_agent_sync.elf.
# Links repo-relative selfhost-pure-gs/runtime/gs_rt_*.s (no libc, no Node, no Python); outputs go to .gs-cache/cas/.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
RT_DIR="$REPO_ROOT/selfhost-pure-gs/runtime"
WORK="$REPO_ROOT/.gs-cache/cas/.zlg_build"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
  as --64 "$RT_DIR/$mod.s" -o "$WORK/$mod.o"
done

build_one() {
  name="$1"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
    "$DIR/$name.c" -o "$WORK/$name.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$WORK/$name.o" \
    "$WORK/gs_rt_fs.o" "$WORK/gs_rt_proc.o" "$WORK/gs_rt_arena.o" "$WORK/gs_rt_json.o" "$WORK/gs_rt_crypto.o" \
    -o "$WORK/${name}_r1.elf"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$WORK/$name.o" \
    "$WORK/gs_rt_fs.o" "$WORK/gs_rt_proc.o" "$WORK/gs_rt_arena.o" "$WORK/gs_rt_json.o" "$WORK/gs_rt_crypto.o" \
    -o "$WORK/${name}_r2.elf"
  h1=$(sha256sum "$WORK/${name}_r1.elf" | cut -d' ' -f1)
  h2=$(sha256sum "$WORK/${name}_r2.elf" | cut -d' ' -f1)
  [ "$h1" = "$h2" ] || { echo "ERR: non-deterministic link for $name" >&2; exit 1; }
  echo "DET=true bin=$name.elf sha256=$h1"
  cp -f "$WORK/${name}_r1.elf" "$DIR/$name.elf"
  chmod 0755 "$DIR/$name.elf"
  readelf_out=$(readelf -l -d "$DIR/$name.elf" 2>&1)
  interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
  dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
  needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
  echo "ELF64_CHECK $name.elf INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
  OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
  [ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
  _p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$interp_cnt"; _p32 "$dyn_cnt"; _p32 "$needed_cnt"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  [ "${1:-2}" = "0" ] && [ "${2:-0}" = "1" ]
  env -i PATH="" "$DIR/$name.elf" --check-elf64 "$DIR/$name.elf"
}

build_one gs_audit_zero_deps
build_one gs_verify_zero_deps
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_release_gate.gs" "$WORK/gs_verify_release_gate.elf" --cli --regions 0 --scalars 1 --scalar-result
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_selfhost_smoke.gs" "$WORK/gs_verify_selfhost_smoke.elf" --cli --regions 0 --scalars 1 --scalar-result
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_unicode_nfc.gs" "$WORK/gs_verify_unicode_nfc.elf" --cli --regions 0 --scalars 1 --scalar-result
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_pure_compile.gs" "$WORK/gs_pure_compile.elf" --cli --regions 0 --scalars 1 --scalar-result
build_one gs_audit_all_bins
build_one gs_verify_all_sha256sums
build_one gs_verify_git_hygiene
build_one gs_verify_examples_manifests
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_pkg_agent_sync.gs" "$WORK/gs_verify_pkg_agent_sync.elf" --cli --regions 0 --scalars 1 --scalar-result
build_one gs_verify_fixed_point_dirs
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_selfhost_src_parity.gs" "$WORK/gs_verify_selfhost_src_parity.elf" --cli --regions 0 --scalars 1 --scalar-result
build_one gs_verify_apps_manifest
build_one gs_verify_runtime_integrity
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_hooks_and_scripts.gs" "$WORK/gs_verify_hooks_and_scripts.elf" --cli --regions 0 --scalars 1 --scalar-result
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_control_plane_bins.gs" "$WORK/gs_verify_control_plane_bins.elf" --cli --regions 0 --scalars 1 --scalar-result
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_verify_gen_stack.gs" "$WORK/gs_verify_gen_stack.elf" --cli --regions 0 --scalars 1 --scalar-result
build_one gs_verify_provenance
build_one gs_verify_all_trees_master
"$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_test_zero_node_runner.gs" "$WORK/gs_test_zero_node_runner.elf" --no-isolate --cli --regions 0 --scalars 1 --scalar-result

env -i PATH="" "$WORK/gs_audit_zero_deps.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_zero_deps.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_release_gate.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_selfhost_smoke.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_unicode_nfc.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_audit_all_bins.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_git_hygiene.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_examples_manifests.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_pkg_agent_sync.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_fixed_point_dirs.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_fixed_point_dirs.elf" --dir-a "$REPO_ROOT/selfhost-pure-gs/gen" --dir-b "$REPO_ROOT/selfhost-pure-gs/gen"
env -i PATH="" "$WORK/gs_verify_selfhost_src_parity.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_apps_manifest.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_runtime_integrity.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_hooks_and_scripts.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_control_plane_bins.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_gen_stack.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_provenance.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/selfhost-pure-gs/gates"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/selfhost-pure-gs/visual-semantics"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/selfhost-pure-gs/gates/bundles-110"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/src-zero-ts-gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/vscode-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/selfhost-pure-gs/gates/master-suites-gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/selfhost-pure-gs/gates/subsystems-gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/apps-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-checkers-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/test/zero-libc-core-suites/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/myvpn"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/vscode-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/slteshka"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-http-wire-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-json-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http/zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers/zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-standalone"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-json-zero-libc/stream"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase2"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase3"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase4"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase5"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/gc-batch2"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/gc-batch3"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/agentic-arena"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-bench-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/gso-cache-zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --root "$REPO_ROOT"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/selfhost-pure-gs/gates/native-authoring-kernel-v2"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch3"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch4"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch5"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch6"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch7"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch8"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch9"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch10"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch11"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch12"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch13"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch14"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch15"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch16"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch17"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch2"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch18"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch19"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers-zero-libc/batch20"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-app/zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch2"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch3"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch4"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch5"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch6"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch7"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch8"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch9"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch10"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch11"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch12"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch13"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch14"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch15"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch16"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch17"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch18"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch19"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch20"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch21"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-subsystems-zero-libc/batch22"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch01"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch02"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch03"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch04"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch05"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch06"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch07"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch08"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch09"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch10"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch11"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch12"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch13"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch14"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch15"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch16"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch17"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch18"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch19"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch20"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch21"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch22"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch23"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch24"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch25"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch26"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch27"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch28"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch29"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch30"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch31"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch32"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch33"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch34"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch35"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch36"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch37"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch38"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch39"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch40"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch41"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch42"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch43"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch44"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch45"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch46"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch47"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch48"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch49"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch50"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch51"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch52"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch53"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch54"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-mjs-zero-libc/batch55"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch10"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch11"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch12"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch13"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch14"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch15"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch16"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch17"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch18"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch19"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch2"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch20"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch21"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch22"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch23"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch24"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch25"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch26"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch27"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch28"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch29"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch3"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch30"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch31"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch32"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch33"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch34"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch35"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch36"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch37"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch38"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch39"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch4"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch40"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch41"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch42"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch43"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch44"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch45"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch46"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch47"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch48"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch49"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch5"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch50"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch51"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch52"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch53"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch54"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch55"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch56"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch57"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch6"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch7"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch8"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/greenchat-zero-libc/batch9"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch10"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch11"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch12"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch13"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch14"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch15"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch16"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch4"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch5"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch6"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch7"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch8"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/http-zero-libc/batch9"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/myvpn/gate"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch10"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch11"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch12"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch13"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch14"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch15"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch16"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch17"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch18"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch19"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch2"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch20"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch21"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch22"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch23"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch24"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch25"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch26"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch27"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch28"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch29"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch3"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch30"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch31"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch32"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch33"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch4"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch5"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch6"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch7"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch8"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-extra-zero-libc/batch9"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-http1/zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/native-json/zero-libc"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$REPO_ROOT/integration/office-managers/gate"
env -i PATH="" "$WORK/gs_test_zero_node_runner.elf" --list >/dev/null

# Positive test for gs_pure_compile.elf
printf 'fn add1(x:int)->int = x+1;\n' > "$WORK/add1.gs"
env -i PATH="" "$WORK/gs_pure_compile.elf" "$WORK/add1.gs" --entry add1 --compiler "$REPO_ROOT/src/generated/gs-native-linux.elf" --out "$WORK/add1.elf"
env -i PATH="" "$WORK/gs_pure_compile.elf" --check-elf64 "$WORK/add1.elf"
echo "PURE_COMPILE_POS=PASS"

# Negative fail-closed tests for gs_audit_zero_deps.elf
mkdir -p "$WORK/neg_audit/src"
printf 'import { z } from "zod";\n' > "$WORK/neg_audit/src/bad.mjs"
if env -i PATH="" "$WORK/gs_audit_zero_deps.elf" --root "$WORK/neg_audit" > "$WORK/neg_audit.out"; then
  echo "ERR: gs_audit_zero_deps expected exit 1" >&2; exit 1
fi
echo "NEG_AUDIT_FAIL_CLOSED=PASS"

# Negative fail-closed tests for gs_verify_zero_deps.elf
mkdir -p "$WORK/neg_pkg/src"
printf '{"dependencies":{"left-pad":"1.0.0"}}\n' > "$WORK/neg_pkg/package.json"
if env -i PATH="" "$WORK/gs_verify_zero_deps.elf" --root "$WORK/neg_pkg" > "$WORK/neg_pkg.out"; then
  echo "ERR: gs_verify_zero_deps expected exit 1 on package.json dep" >&2; exit 1
fi
mkdir -p "$WORK/neg_static/src"
printf 'import foo from "left-pad";\n' > "$WORK/neg_static/src/a.mjs"
if env -i PATH="" "$WORK/gs_verify_zero_deps.elf" --root "$WORK/neg_static" > "$WORK/neg_static.out"; then
  echo "ERR: gs_verify_zero_deps expected exit 1 on static import" >&2; exit 1
fi
mkdir -p "$WORK/neg_dyn/src"
printf 'const m = await import("evil-pkg");\n' > "$WORK/neg_dyn/src/a.mjs"
if env -i PATH="" "$WORK/gs_verify_zero_deps.elf" --root "$WORK/neg_dyn" > "$WORK/neg_dyn.out"; then
  echo "ERR: gs_verify_zero_deps expected exit 1 on dynamic import" >&2; exit 1
fi
echo "NEG_VERIFY_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_release_gate.elf
if env -i PATH="" "$WORK/gs_verify_release_gate.elf" --check-elf64 /bin/sh > "$WORK/neg_rg_dyn.out"; then
  echo "ERR: gs_verify_release_gate expected exit 1 on dynamic /bin/sh" >&2; exit 1
fi
mkdir -p "$WORK/neg_rg_empty"
if env -i PATH="" "$WORK/gs_verify_release_gate.elf" --root "$WORK/neg_rg_empty" > "$WORK/neg_rg_empty.out"; then
  echo "ERR: gs_verify_release_gate expected exit 1 on missing artifacts" >&2; exit 1
fi
mkdir -p "$WORK/neg_rg_doc/docs/generated"
printf '# hand-edited doc without generated header\n' > "$WORK/neg_rg_doc/docs/generated/index.md"
if env -i PATH="" "$WORK/gs_verify_release_gate.elf" --root "$WORK/neg_rg_doc" > "$WORK/neg_rg_doc.out"; then
  echo "ERR: gs_verify_release_gate expected exit 1 on doc drift" >&2; exit 1
fi
echo "NEG_RELEASE_GATE_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_selfhost_smoke.elf
if env -i PATH="" "$WORK/gs_verify_selfhost_smoke.elf" --check-elf64 /bin/sh > "$WORK/neg_sm_dyn.out"; then
  echo "ERR: gs_verify_selfhost_smoke expected exit 1 on dynamic /bin/sh" >&2; exit 1
fi
mkdir -p "$WORK/neg_sm_empty"
if env -i PATH="" "$WORK/gs_verify_selfhost_smoke.elf" --root "$REPO_ROOT" --gen-dir "$WORK/neg_sm_empty" > "$WORK/neg_sm_empty.out"; then
  echo "ERR: gs_verify_selfhost_smoke expected exit 1 on missing gen dir" >&2; exit 1
fi
echo "NEG_SMOKE_FAIL_CLOSED=2/2_PASS"

# Negative fail-closed tests for gs_verify_unicode_nfc.elf
mkdir -p "$WORK/neg_nfc_missing/src/selfhost"
if env -i PATH="" "$WORK/gs_verify_unicode_nfc.elf" --root "$WORK/neg_nfc_missing" > "$WORK/neg_nfc_missing.out"; then
  echo "ERR: gs_verify_unicode_nfc expected exit 1 on missing file" >&2; exit 1
fi
printf '// BEGIN GENERATED UCD 17.0 TABLES\n// bad pin\nfn nfc_ccc(c:int)->int = ((c;\n// END GENERATED UCD 17.0 TABLES\n' > "$WORK/neg_nfc_missing/src/selfhost/unicode-nfc.gs"
if env -i PATH="" "$WORK/gs_verify_unicode_nfc.elf" --root "$WORK/neg_nfc_missing" > "$WORK/neg_nfc_bad.out"; then
  echo "ERR: gs_verify_unicode_nfc expected exit 1 on bad pin/parens" >&2; exit 1
fi
echo "NEG_UNICODE_NFC_FAIL_CLOSED=2/2_PASS"

# Negative fail-closed tests for gs_pure_compile.elf
if env -i PATH="" "$WORK/gs_pure_compile.elf" "$WORK/add1.gs" --entry add1 --compiler /bin/sh > "$WORK/neg_pc_dyn.out"; then
  echo "ERR: gs_pure_compile expected exit 1 on dynamic compiler" >&2; exit 1
fi
if env -i PATH="" "$WORK/gs_pure_compile.elf" "$WORK/add1.gs" --entry missing_fn --compiler "$REPO_ROOT/src/generated/gs-native-linux.elf" > "$WORK/neg_pc_miss.out"; then
  echo "ERR: gs_pure_compile expected exit 1 on missing entry" >&2; exit 1
fi
echo "NEG_PURE_COMPILE_FAIL_CLOSED=2/2_PASS"

# Negative fail-closed tests for gs_audit_all_bins.elf
mkdir -p "$WORK/neg_bins_empty"
if env -i PATH="" "$WORK/gs_audit_all_bins.elf" --dir "$WORK/neg_bins_empty" > "$WORK/neg_bins_empty.out"; then
  echo "ERR: gs_audit_all_bins expected exit 1 on empty dir" >&2; exit 1
fi
mkdir -p "$WORK/neg_bins_bad"
cp /bin/sh "$WORK/neg_bins_bad/bad.elf"
if env -i PATH="" "$WORK/gs_audit_all_bins.elf" --dir "$WORK/neg_bins_bad" > "$WORK/neg_bins_bad.out"; then
  echo "ERR: gs_audit_all_bins expected exit 1 on dynamic ELF" >&2; exit 1
fi
echo "NEG_ALL_BINS_FAIL_CLOSED=2/2_PASS"

# Negative fail-closed tests for gs_verify_all_sha256sums.elf
mkdir -p "$WORK/neg_sums_empty"
if env -i PATH="" "$WORK/gs_verify_all_sha256sums.elf" --dir "$WORK/neg_sums_empty" > "$WORK/neg_sums_empty.out"; then
  echo "ERR: gs_verify_all_sha256sums expected exit 1 on empty dir" >&2; exit 1
fi
mkdir -p "$WORK/neg_sums_bad"
printf 'hello\n' > "$WORK/neg_sums_bad/a.txt"
printf '0000000000000000000000000000000000000000000000000000000000000000  a.txt\n' > "$WORK/neg_sums_bad/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_sha256sums.elf" --dir "$WORK/neg_sums_bad" > "$WORK/neg_sums_bad.out"; then
  echo "ERR: gs_verify_all_sha256sums expected exit 1 on hash mismatch" >&2; exit 1
fi
echo "NEG_ALL_SHA256SUMS_FAIL_CLOSED=2/2_PASS"

# Negative fail-closed tests for gs_verify_git_hygiene.elf
mkdir -p "$WORK/neg_hyg_py/selfhost-pure-gs" "$WORK/neg_hyg_tmp/.gs-cache"
printf 'print(1)\n' > "$WORK/neg_hyg_py/selfhost-pure-gs/bad.py"
if env -i PATH="" "$WORK/gs_verify_git_hygiene.elf" --root "$WORK/neg_hyg_py" > "$WORK/neg_hyg_py.out"; then
  echo "ERR: gs_verify_git_hygiene expected exit 1 on .py in pure-GS dir" >&2; exit 1
fi
printf 'stale\n' > "$WORK/neg_hyg_tmp/.gs-cache/.verify.123"
if env -i PATH="" "$WORK/gs_verify_git_hygiene.elf" --root "$WORK/neg_hyg_tmp" > "$WORK/neg_hyg_tmp.out"; then
  echo "ERR: gs_verify_git_hygiene expected exit 1 on .gs-cache residue" >&2; exit 1
fi
echo "NEG_GIT_HYGIENE_FAIL_CLOSED=2/2_PASS"

# Negative fail-closed tests for gs_verify_examples_manifests.elf
mkdir -p "$WORK/neg_ex_json/examples/bad"
printf '{invalid json\n' > "$WORK/neg_ex_json/examples/bad/gs-code.json"
if env -i PATH="" "$WORK/gs_verify_examples_manifests.elf" --root "$WORK/neg_ex_json" > "$WORK/neg_ex_json.out"; then
  echo "ERR: gs_verify_examples_manifests expected exit 1 on bad JSON" >&2; exit 1
fi
mkdir -p "$WORK/neg_ex_name/examples/index"
printf '{"schema":"gs-code/project-v1","documentation":{"title":"Bad"}}\n' > "$WORK/neg_ex_name/examples/index/gs-code.json"
if env -i PATH="" "$WORK/gs_verify_examples_manifests.elf" --root "$WORK/neg_ex_name" > "$WORK/neg_ex_name.out"; then
  echo "ERR: gs_verify_examples_manifests expected exit 1 on reserved doc dir name" >&2; exit 1
fi
mkdir -p "$WORK/neg_ex_contract/examples/demo"
printf '{"schema":"gs-code/project-v1","contracts":{"specification":"missing.json","bindings":"b.json"}}\n' > "$WORK/neg_ex_contract/examples/demo/gs-code.json"
if env -i PATH="" "$WORK/gs_verify_examples_manifests.elf" --root "$WORK/neg_ex_contract" > "$WORK/neg_ex_contract.out"; then
  echo "ERR: gs_verify_examples_manifests expected exit 1 on missing contract spec" >&2; exit 1
fi
echo "NEG_EXAMPLES_MANIFESTS_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_pkg_agent_sync.elf
mkdir -p "$WORK/neg_pa_ver/docs"
printf 'doc\n' > "$WORK/neg_pa_ver/docs/VISION.md"
printf '{}\n' > "$WORK/neg_pa_ver/docs/vision.json"
printf '{"name":"gs-code","version":"0.5.0","dependencies":{}}\n' > "$WORK/neg_pa_ver/package.json"
printf '{"schema":"gs-code/agent-guide-v1","version":"0.9.9","vision":{"documentation":"docs/VISION.md","source":"docs/vision.json"}}\n' > "$WORK/neg_pa_ver/gs-agent.json"
if env -i PATH="" "$WORK/gs_verify_pkg_agent_sync.elf" --root "$WORK/neg_pa_ver" > "$WORK/neg_pa_ver.out"; then
  echo "ERR: gs_verify_pkg_agent_sync expected exit 1 on version mismatch" >&2; exit 1
fi
mkdir -p "$WORK/neg_pa_dep/docs"
printf 'doc\n' > "$WORK/neg_pa_dep/docs/VISION.md"
printf '{}\n' > "$WORK/neg_pa_dep/docs/vision.json"
printf '{"name":"gs-code","version":"0.5.0","dependencies":{"zod":"3.0.0"}}\n' > "$WORK/neg_pa_dep/package.json"
printf '{"schema":"gs-code/agent-guide-v1","version":"0.5.0","vision":{"documentation":"docs/VISION.md","source":"docs/vision.json"}}\n' > "$WORK/neg_pa_dep/gs-agent.json"
if env -i PATH="" "$WORK/gs_verify_pkg_agent_sync.elf" --root "$WORK/neg_pa_dep" > "$WORK/neg_pa_dep.out"; then
  echo "ERR: gs_verify_pkg_agent_sync expected exit 1 on non-empty dependencies" >&2; exit 1
fi
mkdir -p "$WORK/neg_pa_vis"
printf '{"name":"gs-code","version":"0.5.0","dependencies":{}}\n' > "$WORK/neg_pa_vis/package.json"
printf '{"schema":"gs-code/agent-guide-v1","version":"0.5.0","vision":{"documentation":"docs/MISSING.md","source":"docs/vision.json"}}\n' > "$WORK/neg_pa_vis/gs-agent.json"
if env -i PATH="" "$WORK/gs_verify_pkg_agent_sync.elf" --root "$WORK/neg_pa_vis" > "$WORK/neg_pa_vis.out"; then
  echo "ERR: gs_verify_pkg_agent_sync expected exit 1 on missing vision doc" >&2; exit 1
fi
echo "NEG_PKG_AGENT_SYNC_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_fixed_point_dirs.elf
mkdir -p "$WORK/neg_fp_a" "$WORK/neg_fp_b"
for f in native-source-inventory-builder-linux.elf native-source-inventory-resolver-linux.elf native-record-projector-linux.elf native-record-emitter-linux.elf native-record-elf-linker-linux.elf native-record-instruction-atlas.s32; do
  cp -f "$REPO_ROOT/selfhost-pure-gs/gen/$f" "$WORK/neg_fp_a/$f"
  cp -f "$REPO_ROOT/selfhost-pure-gs/gen/$f" "$WORK/neg_fp_b/$f"
done
printf 'X' >> "$WORK/neg_fp_b/native-record-emitter-linux.elf"
if env -i PATH="" "$WORK/gs_verify_fixed_point_dirs.elf" --dir-a "$WORK/neg_fp_a" --dir-b "$WORK/neg_fp_b" > "$WORK/neg_fp_tamper.out"; then
  echo "ERR: gs_verify_fixed_point_dirs expected exit 1 on tampered stage" >&2; exit 1
fi
rm -f "$WORK/neg_fp_b/native-record-emitter-linux.elf"
if env -i PATH="" "$WORK/gs_verify_fixed_point_dirs.elf" --dir-a "$WORK/neg_fp_a" --dir-b "$WORK/neg_fp_b" > "$WORK/neg_fp_miss.out"; then
  echo "ERR: gs_verify_fixed_point_dirs expected exit 1 on missing stage" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_fp_a/native-record-emitter-linux.elf"
cp -f /bin/sh "$WORK/neg_fp_b/native-record-emitter-linux.elf"
if env -i PATH="" "$WORK/gs_verify_fixed_point_dirs.elf" --dir-a "$WORK/neg_fp_a" --dir-b "$WORK/neg_fp_b" > "$WORK/neg_fp_dyn.out"; then
  echo "ERR: gs_verify_fixed_point_dirs expected exit 1 on dynamic ELF stage" >&2; exit 1
fi
echo "NEG_FIXED_POINT_DIRS_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_selfhost_src_parity.elf
mkdir -p "$WORK/neg_sp_drift/src/selfhost" "$WORK/neg_sp_drift/selfhost-pure-gs/src"
for f in source-inventory-builder.gs source-inventory-resolver.gs record-projector.gs record-emitter.gs record-elf-linker.gs; do
  cp -f "$REPO_ROOT/src/selfhost/$f" "$WORK/neg_sp_drift/src/selfhost/$f"
  cp -f "$REPO_ROOT/selfhost-pure-gs/src/$f" "$WORK/neg_sp_drift/selfhost-pure-gs/src/$f"
done
cp -f "$REPO_ROOT/src/selfhost/sha256.gs" "$WORK/neg_sp_drift/src/selfhost/sha256.gs"
printf '// drift\n' >> "$WORK/neg_sp_drift/selfhost-pure-gs/src/record-emitter.gs"
if env -i PATH="" "$WORK/gs_verify_selfhost_src_parity.elf" --root "$WORK/neg_sp_drift" > "$WORK/neg_sp_drift.out"; then
  echo "ERR: gs_verify_selfhost_src_parity expected exit 1 on source drift" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/src/record-emitter.gs" "$WORK/neg_sp_drift/selfhost-pure-gs/src/record-emitter.gs"
rm -f "$WORK/neg_sp_drift/src/selfhost/sha256.gs"
if env -i PATH="" "$WORK/gs_verify_selfhost_src_parity.elf" --root "$WORK/neg_sp_drift" > "$WORK/neg_sp_nosha.out"; then
  echo "ERR: gs_verify_selfhost_src_parity expected exit 1 on missing sha256.gs" >&2; exit 1
fi
echo "NEG_SELFHOST_SRC_PARITY_FAIL_CLOSED=2/2_PASS"

# Negative fail-closed tests for gs_verify_apps_manifest.elf
mkdir -p "$WORK/neg_am_sha/apps/pure-gs/demo"
printf 'fn f()->int = 1;\n' > "$WORK/neg_am_sha/apps/pure-gs/demo/main.gs"
printf '{"schemaVersion":"v2","s1_s5_bytes":100,"launcher_bytes":10,"apps":[{"name":"demo","entry_fn":"f","scalars":1,"source_bytes":10,"source_sha256":"bad"}]}\n' > "$WORK/neg_am_sha/apps/pure-gs/manifest.json"
if env -i PATH="" "$WORK/gs_verify_apps_manifest.elf" --root "$WORK/neg_am_sha" > "$WORK/neg_am_sha.out"; then
  echo "ERR: gs_verify_apps_manifest expected exit 1 on invalid sha256 hex" >&2; exit 1
fi
mkdir -p "$WORK/neg_am_miss/apps/pure-gs/demo"
printf '{"schemaVersion":"v2","s1_s5_bytes":100,"launcher_bytes":10,"apps":[{"name":"demo","entry_fn":"f","scalars":1,"source_bytes":10,"source_sha256":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"}]}\n' > "$WORK/neg_am_miss/apps/pure-gs/manifest.json"
if env -i PATH="" "$WORK/gs_verify_apps_manifest.elf" --root "$WORK/neg_am_miss" > "$WORK/neg_am_miss.out"; then
  echo "ERR: gs_verify_apps_manifest expected exit 1 on missing main.gs" >&2; exit 1
fi
mkdir -p "$WORK/neg_am_forb/apps/pure-gs/demo"
printf 'fn f()->int = 1;\n' > "$WORK/neg_am_forb/apps/pure-gs/demo/main.gs"
printf '// bad\n' > "$WORK/neg_am_forb/apps/pure-gs/demo/leak.js"
printf '{"schemaVersion":"v2","s1_s5_bytes":100,"launcher_bytes":10,"apps":[{"name":"demo","entry_fn":"f","scalars":1,"source_bytes":10,"source_sha256":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"}]}\n' > "$WORK/neg_am_forb/apps/pure-gs/manifest.json"
if env -i PATH="" "$WORK/gs_verify_apps_manifest.elf" --root "$WORK/neg_am_forb" > "$WORK/neg_am_forb.out"; then
  echo "ERR: gs_verify_apps_manifest expected exit 1 on forbidden .js in app dir" >&2; exit 1
fi
echo "NEG_APPS_MANIFEST_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_runtime_integrity.elf
mkdir -p "$WORK/neg_ri_base/selfhost-pure-gs/runtime"
cp -f "$REPO_ROOT/selfhost-pure-gs/runtime/"* "$WORK/neg_ri_base/selfhost-pure-gs/runtime/"
printf '// tamper\n' >> "$WORK/neg_ri_base/selfhost-pure-gs/runtime/gs_rt_net.s"
if env -i PATH="" "$WORK/gs_verify_runtime_integrity.elf" --root "$WORK/neg_ri_base" > "$WORK/neg_ri_tamper.out"; then
  echo "ERR: gs_verify_runtime_integrity expected exit 1 on tampered runtime file" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_net.s" "$WORK/neg_ri_base/selfhost-pure-gs/runtime/gs_rt_net.s"
rm -f "$WORK/neg_ri_base/selfhost-pure-gs/runtime/gs_rt_net.s"
if env -i PATH="" "$WORK/gs_verify_runtime_integrity.elf" --root "$WORK/neg_ri_base" > "$WORK/neg_ri_miss.out"; then
  echo "ERR: gs_verify_runtime_integrity expected exit 1 on missing gs_rt_net.s" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/runtime/gs_rt_net.s" "$WORK/neg_ri_base/selfhost-pure-gs/runtime/gs_rt_net.s"
printf '# leak\n' > "$WORK/neg_ri_base/selfhost-pure-gs/runtime/leak.py"
if env -i PATH="" "$WORK/gs_verify_runtime_integrity.elf" --root "$WORK/neg_ri_base" > "$WORK/neg_ri_forb.out"; then
  echo "ERR: gs_verify_runtime_integrity expected exit 1 on forbidden .py in runtime dir" >&2; exit 1
fi
echo "NEG_RUNTIME_INTEGRITY_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_hooks_and_scripts.elf
mkdir -p "$WORK/neg_hs/scripts" "$WORK/neg_hs/.githooks"
for f in scripts/verify-pure-gs-revolution.sh scripts/gs-run.sh scripts/gs-land.sh scripts/gs-self-test.sh scripts/gs-doctor.sh .githooks/pre-commit; do
  printf '#!/bin/sh\necho ok\n' > "$WORK/neg_hs/$f"
  chmod 0755 "$WORK/neg_hs/$f"
done
printf 'python3 -V\n' >> "$WORK/neg_hs/scripts/gs-run.sh"
if env -i PATH="" "$WORK/gs_verify_hooks_and_scripts.elf" --root "$WORK/neg_hs" > "$WORK/neg_hs_tok.out"; then
  echo "ERR: gs_verify_hooks_and_scripts expected exit 1 on forbidden python3 token" >&2; exit 1
fi
printf '#!/bin/sh\necho ok\n' > "$WORK/neg_hs/scripts/gs-run.sh"
chmod 0644 "$WORK/neg_hs/scripts/gs-run.sh"
if env -i PATH="" "$WORK/gs_verify_hooks_and_scripts.elf" --root "$WORK/neg_hs" > "$WORK/neg_hs_mode.out"; then
  echo "ERR: gs_verify_hooks_and_scripts expected exit 1 on missing exec bit" >&2; exit 1
fi
chmod 0755 "$WORK/neg_hs/scripts/gs-run.sh"
printf '#!/usr/bin/env bash\necho ok\n' > "$WORK/neg_hs/scripts/gs-run.sh"
if env -i PATH="" "$WORK/gs_verify_hooks_and_scripts.elf" --root "$WORK/neg_hs" > "$WORK/neg_hs_shb.out"; then
  echo "ERR: gs_verify_hooks_and_scripts expected exit 1 on non-POSIX shebang" >&2; exit 1
fi
echo "NEG_HOOKS_AND_SCRIPTS_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_control_plane_bins.elf
mkdir -p "$WORK/neg_cpb/selfhost-pure-gs/bin"
for b in gs_launcher_p2.elf gs_elf64_guard.elf gs_system_gate.elf gs_app_policy.elf gs_abi_guard.elf gs_cas_guard.elf gs_sha256.elf gs_core_util.elf gs_fs_ops.elf gs_mktemp.elf gs_pack_le.elf gs_env_exec.elf gs_od_read.elf; do
  cp -f "$REPO_ROOT/selfhost-pure-gs/bin/$b" "$WORK/neg_cpb/selfhost-pure-gs/bin/$b"
done
rm -f "$WORK/neg_cpb/selfhost-pure-gs/bin/gs_cas_guard.elf"
if env -i PATH="" "$WORK/gs_verify_control_plane_bins.elf" --root "$WORK/neg_cpb" > "$WORK/neg_cpb_miss.out"; then
  echo "ERR: gs_verify_control_plane_bins expected exit 1 on missing binary" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/bin/gs_cas_guard.elf" "$WORK/neg_cpb/selfhost-pure-gs/bin/gs_cas_guard.elf"
chmod 0644 "$WORK/neg_cpb/selfhost-pure-gs/bin/gs_cas_guard.elf"
if env -i PATH="" "$WORK/gs_verify_control_plane_bins.elf" --root "$WORK/neg_cpb" > "$WORK/neg_cpb_mode.out"; then
  echo "ERR: gs_verify_control_plane_bins expected exit 1 on non-exec binary" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_cpb/selfhost-pure-gs/bin/gs_cas_guard.elf"
chmod 0755 "$WORK/neg_cpb/selfhost-pure-gs/bin/gs_cas_guard.elf"
if env -i PATH="" "$WORK/gs_verify_control_plane_bins.elf" --root "$WORK/neg_cpb" > "$WORK/neg_cpb_dyn.out"; then
  echo "ERR: gs_verify_control_plane_bins expected exit 1 on dynamic ELF" >&2; exit 1
fi
echo "NEG_CONTROL_PLANE_BINS_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for gs_verify_gen_stack.elf
mkdir -p "$WORK/neg_gs/selfhost-pure-gs/gen"
for s in native-source-inventory-builder-linux.elf native-source-inventory-resolver-linux.elf native-record-projector-linux.elf native-record-emitter-linux.elf native-record-elf-linker-linux.elf native-record-instruction-atlas.s32; do
  cp -f "$REPO_ROOT/selfhost-pure-gs/gen/$s" "$WORK/neg_gs/selfhost-pure-gs/gen/$s"
done
rm -f "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-emitter-linux.elf"
if env -i PATH="" "$WORK/gs_verify_gen_stack.elf" --root "$WORK/neg_gs" > "$WORK/neg_gs_miss.out"; then
  echo "ERR: gs_verify_gen_stack expected exit 1 on missing stage" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/gen/native-record-emitter-linux.elf" "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-emitter-linux.elf"
chmod 0644 "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-emitter-linux.elf"
if env -i PATH="" "$WORK/gs_verify_gen_stack.elf" --root "$WORK/neg_gs" > "$WORK/neg_gs_mode.out"; then
  echo "ERR: gs_verify_gen_stack expected exit 1 on non-exec stage" >&2; exit 1
fi
chmod 0755 "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-emitter-linux.elf"
rm -f "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-instruction-atlas.s32"
if env -i PATH="" "$WORK/gs_verify_gen_stack.elf" --root "$WORK/neg_gs" > "$WORK/neg_gs_atlas.out"; then
  echo "ERR: gs_verify_gen_stack expected exit 1 on missing atlas" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/gen/native-record-instruction-atlas.s32" "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-instruction-atlas.s32"
cp -f /bin/sh "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-emitter-linux.elf"
chmod 0755 "$WORK/neg_gs/selfhost-pure-gs/gen/native-record-emitter-linux.elf"
if env -i PATH="" "$WORK/gs_verify_gen_stack.elf" --root "$WORK/neg_gs" > "$WORK/neg_gs_dyn.out"; then
  echo "ERR: gs_verify_gen_stack expected exit 1 on dynamic ELF" >&2; exit 1
fi
echo "NEG_GEN_STACK_FAIL_CLOSED=4/4_PASS"

# Differential parity + negative fail-closed tests for gs_verify_provenance.elf
sh "$REPO_ROOT/selfhost-pure-gs/provenance/verify_provenance.sh" > "$WORK/prov_sh.out"
grep -q 'GS_PROVENANCE_RECEIPTS=PASS:9 FAIL:0' "$WORK/prov_sh.out"
mkdir -p "$WORK/neg_prov/selfhost-pure-gs/provenance"
printf 'hello\n' > "$WORK/neg_prov/selfhost-pure-gs/provenance/a.txt"
AHASH=$(sha256sum "$WORK/neg_prov/selfhost-pure-gs/provenance/a.txt" | cut -d' ' -f1)
printf '%s  selfhost-pure-gs/provenance/a.txt\n' "$AHASH" > "$WORK/neg_prov/selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS"
env -i PATH="" "$WORK/gs_verify_provenance.elf" --root "$WORK/neg_prov" > "$WORK/neg_prov_ok.out"
printf 'tamper\n' >> "$WORK/neg_prov/selfhost-pure-gs/provenance/a.txt"
if env -i PATH="" "$WORK/gs_verify_provenance.elf" --root "$WORK/neg_prov" > "$WORK/neg_prov_tamper.out"; then
  echo "ERR: gs_verify_provenance expected exit 1 on tampered file" >&2; exit 1
fi
rm -f "$WORK/neg_prov/selfhost-pure-gs/provenance/a.txt"
if env -i PATH="" "$WORK/gs_verify_provenance.elf" --root "$WORK/neg_prov" > "$WORK/neg_prov_miss.out"; then
  echo "ERR: gs_verify_provenance expected exit 1 on missing file" >&2; exit 1
fi
printf '%s  ../outside.txt\n' "$AHASH" > "$WORK/neg_prov/selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_provenance.elf" --root "$WORK/neg_prov" > "$WORK/neg_prov_trav.out"; then
  echo "ERR: gs_verify_provenance expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_PROVENANCE_FAIL_CLOSED=3/3_PASS"

# Negative fail-closed tests for
mkdir -p "$WORK/neg_gd/selfhost-pure-gs/gates/bin" "$WORK/neg_gd/selfhost-pure-gs/gates/src"
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/SHA256SUMS" "$WORK/neg_gd/selfhost-pure-gs/gates/SHA256SUMS"
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/bin/"* "$WORK/neg_gd/selfhost-pure-gs/gates/bin/"
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/src/"* "$WORK/neg_gd/selfhost-pure-gs/gates/src/"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gd/selfhost-pure-gs/gates" > "$WORK/neg_gd_ok.out"
printf '// tamper\n' >> "$WORK/neg_gd/selfhost-pure-gs/gates/src/gs_land_gate.gs"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gd/selfhost-pure-gs/gates" > "$WORK/neg_gd_tamper.out"; then
  echo "ERR: gs_verify_gates_dir expected exit 1 on tampered .gs" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/src/gs_land_gate.gs" "$WORK/neg_gd/selfhost-pure-gs/gates/src/gs_land_gate.gs"
chmod 0644 "$WORK/neg_gd/selfhost-pure-gs/gates/bin/gs_land_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gd/selfhost-pure-gs/gates" > "$WORK/neg_gd_mode.out"; then
  echo "ERR: gs_verify_gates_dir expected exit 1 on non-exec ELF" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_gd/selfhost-pure-gs/gates/bin/gs_land_gate.elf"
chmod 0755 "$WORK/neg_gd/selfhost-pure-gs/gates/bin/gs_land_gate.elf"
SH_H=$(sha256sum "$WORK/neg_gd/selfhost-pure-gs/gates/bin/gs_land_gate.elf" | cut -d' ' -f1)
printf '%s  bin/gs_land_gate.elf\n' "$SH_H" > "$WORK/neg_gd/selfhost-pure-gs/gates/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gd/selfhost-pure-gs/gates" > "$WORK/neg_gd_dyn.out"; then
  echo "ERR: gs_verify_gates_dir expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_H" > "$WORK/neg_gd/selfhost-pure-gs/gates/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gd/selfhost-pure-gs/gates" > "$WORK/neg_gd_trav.out"; then
  echo "ERR: gs_verify_gates_dir expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_GATES_DIR_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for
mkdir -p "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/bin" "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/src"
cp -f "$REPO_ROOT/selfhost-pure-gs/visual-semantics/SHA256SUMS" "$REPO_ROOT/selfhost-pure-gs/visual-semantics/verify_all.sh" "$REPO_ROOT/selfhost-pure-gs/visual-semantics/MANIFEST.md" "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/"
cp -f "$REPO_ROOT/selfhost-pure-gs/visual-semantics/bin/"* "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/bin/"
cp -f "$REPO_ROOT/selfhost-pure-gs/visual-semantics/src/"* "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/src/"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vs/selfhost-pure-gs/visual-semantics" > "$WORK/neg_vs_ok.out"
printf '// tamper\n' >> "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/src/uvs_acceptance_gate.gs"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vs/selfhost-pure-gs/visual-semantics" > "$WORK/neg_vs_tamper.out"; then
  echo "ERR: gs_verify_visual_semantics expected exit 1 on tampered .gs" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/visual-semantics/src/uvs_acceptance_gate.gs" "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/src/uvs_acceptance_gate.gs"
chmod 0644 "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/bin/uvs_acceptance_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vs/selfhost-pure-gs/visual-semantics" > "$WORK/neg_vs_mode.out"; then
  echo "ERR: gs_verify_visual_semantics expected exit 1 on non-exec ELF" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/bin/uvs_acceptance_gate.elf"
chmod 0755 "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/bin/uvs_acceptance_gate.elf"
SH_VH=$(sha256sum "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/bin/uvs_acceptance_gate.elf" | cut -d' ' -f1)
printf '%s  bin/uvs_acceptance_gate.elf\n' "$SH_VH" > "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vs/selfhost-pure-gs/visual-semantics" > "$WORK/neg_vs_dyn.out"; then
  echo "ERR: gs_verify_visual_semantics expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_VH" > "$WORK/neg_vs/selfhost-pure-gs/visual-semantics/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vs/selfhost-pure-gs/visual-semantics" > "$WORK/neg_vs_trav.out"; then
  echo "ERR: gs_verify_visual_semantics expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_VISUAL_SEMANTICS_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_bundles_110.elf
mkdir -p "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110"
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/bundles-110/"* "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110" > "$WORK/neg_b110_ok.out"
printf '// tamper\n' >> "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110" > "$WORK/neg_b110_tamper.out"; then
  echo "ERR: gs_verify_bundles_110 expected exit 1 on tampered .gs" >&2; exit 1
fi
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.c" "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.c"
chmod 0644 "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110" > "$WORK/neg_b110_mode.out"; then
  echo "ERR: gs_verify_bundles_110 expected exit 1 on non-exec ELF" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.elf"
chmod 0755 "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.elf"
SH_BH=$(sha256sum "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/bundles_110_suite_gate.elf" | cut -d' ' -f1)
printf '%s  bundles_110_suite_gate.elf\n' "$SH_BH" > "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110" > "$WORK/neg_b110_dyn.out"; then
  echo "ERR: gs_verify_bundles_110 expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_BH" > "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_b110/selfhost-pure-gs/gates/bundles-110" > "$WORK/neg_b110_trav.out"; then
  echo "ERR: gs_verify_bundles_110 expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_BUNDLES_110_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_src_zero_ts_gate.elf
mkdir -p "$WORK/neg_sztg/integration/src-zero-ts-gate"
cp -f "$REPO_ROOT/integration/src-zero-ts-gate/"* "$WORK/neg_sztg/integration/src-zero-ts-gate/"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sztg/integration/src-zero-ts-gate" > "$WORK/neg_sztg_ok.out"
printf '// tamper\n' >> "$WORK/neg_sztg/integration/src-zero-ts-gate/src_zero_ts_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sztg/integration/src-zero-ts-gate" > "$WORK/neg_sztg_tamper.out"; then
  echo "ERR: gs_verify_src_zero_ts_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f "$REPO_ROOT/integration/src-zero-ts-gate/src_zero_ts_gate.c" "$WORK/neg_sztg/integration/src-zero-ts-gate/src_zero_ts_gate.c"
chmod 0644 "$WORK/neg_sztg/integration/src-zero-ts-gate/src_zero_ts_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sztg/integration/src-zero-ts-gate" > "$WORK/neg_sztg_mode.out"; then
  echo "ERR: gs_verify_src_zero_ts_gate expected exit 1 on non-exec ELF" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_sztg/integration/src-zero-ts-gate/src_zero_ts_gate.elf"
chmod 0755 "$WORK/neg_sztg/integration/src-zero-ts-gate/src_zero_ts_gate.elf"
SH_ZH=$(sha256sum "$WORK/neg_sztg/integration/src-zero-ts-gate/src_zero_ts_gate.elf" | cut -d' ' -f1)
printf '%s  src_zero_ts_gate.elf\n' "$SH_ZH" > "$WORK/neg_sztg/integration/src-zero-ts-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sztg/integration/src-zero-ts-gate" > "$WORK/neg_sztg_dyn.out"; then
  echo "ERR: gs_verify_src_zero_ts_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_ZH" > "$WORK/neg_sztg/integration/src-zero-ts-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sztg/integration/src-zero-ts-gate" > "$WORK/neg_sztg_trav.out"; then
  echo "ERR: gs_verify_src_zero_ts_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SRC_ZERO_TS_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_native_subsystems_gate.elf
mkdir -p "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate"
cp -f "$REPO_ROOT/integration/native-subsystems-zero-libc/gate/"* "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/"
env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate" > "$WORK/neg_nsg_ok.out"
printf '// tamper\n' >> "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate" > "$WORK/neg_nsg_tamper.out"; then
  echo "ERR: gs_verify_native_subsystems_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f "$REPO_ROOT/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.c" "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.c"
chmod 0644 "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate" > "$WORK/neg_nsg_mode.out"; then
  echo "ERR: gs_verify_native_subsystems_gate expected exit 1 on non-exec ELF" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf"
chmod 0755 "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf"
SH_NH=$(sha256sum "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf" | cut -d' ' -f1)
printf '%s  native_subsystems_suite_gate.elf\n' "$SH_NH" > "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate" > "$WORK/neg_nsg_dyn.out"; then
  echo "ERR: gs_verify_native_subsystems_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_NH" > "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nsg/integration/native-subsystems-zero-libc/gate" > "$WORK/neg_nsg_trav.out"; then
  echo "ERR: gs_verify_native_subsystems_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_NATIVE_SUBSYSTEMS_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_office_managers_gate.elf
mkdir -p "$WORK/neg_omg/integration/office-managers-zero-libc/gate"
cp -f "$REPO_ROOT/integration/office-managers-zero-libc/gate/"* "$WORK/neg_omg/integration/office-managers-zero-libc/gate/"
chmod 0644 "$WORK/neg_omg/integration/office-managers-zero-libc/gate/om_policy_verifiers_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omg/integration/office-managers-zero-libc/gate" > "$WORK/neg_omg_noexec.out"; then
  echo "ERR: gs_verify_office_managers_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_omg/integration/office-managers-zero-libc/gate/om_policy_verifiers_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_omg/integration/office-managers-zero-libc/gate/om_policy_verifiers_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omg/integration/office-managers-zero-libc/gate" > "$WORK/neg_omg_tamper.out"; then
  echo "ERR: gs_verify_office_managers_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_omg/integration/office-managers-zero-libc/gate/om_policy_verifiers_suite_gate.elf"
chmod 0755 "$WORK/neg_omg/integration/office-managers-zero-libc/gate/om_policy_verifiers_suite_gate.elf"
SH_OH=$(sha256sum "$WORK/neg_omg/integration/office-managers-zero-libc/gate/om_policy_verifiers_suite_gate.elf" | cut -d' ' -f1)
printf '%s  om_policy_verifiers_suite_gate.elf\n' "$SH_OH" > "$WORK/neg_omg/integration/office-managers-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omg/integration/office-managers-zero-libc/gate" > "$WORK/neg_omg_dyn.out"; then
  echo "ERR: gs_verify_office_managers_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_OH" > "$WORK/neg_omg/integration/office-managers-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omg/integration/office-managers-zero-libc/gate" > "$WORK/neg_omg_trav.out"; then
  echo "ERR: gs_verify_office_managers_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_OFFICE_MANAGERS_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_http_suite_gate.elf
mkdir -p "$WORK/neg_hsg/integration/http-zero-libc/gate"
cp -f "$REPO_ROOT/integration/http-zero-libc/gate/"* "$WORK/neg_hsg/integration/http-zero-libc/gate/"
chmod 0644 "$WORK/neg_hsg/integration/http-zero-libc/gate/http_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hsg/integration/http-zero-libc/gate" > "$WORK/neg_hsg_noexec.out"; then
  echo "ERR: gs_verify_http_suite_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_hsg/integration/http-zero-libc/gate/http_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_hsg/integration/http-zero-libc/gate/http_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hsg/integration/http-zero-libc/gate" > "$WORK/neg_hsg_tamper.out"; then
  echo "ERR: gs_verify_http_suite_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_hsg/integration/http-zero-libc/gate/http_suite_gate.elf"
chmod 0755 "$WORK/neg_hsg/integration/http-zero-libc/gate/http_suite_gate.elf"
SH_HH=$(sha256sum "$WORK/neg_hsg/integration/http-zero-libc/gate/http_suite_gate.elf" | cut -d' ' -f1)
printf '%s  http_suite_gate.elf\n' "$SH_HH" > "$WORK/neg_hsg/integration/http-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hsg/integration/http-zero-libc/gate" > "$WORK/neg_hsg_dyn.out"; then
  echo "ERR: gs_verify_http_suite_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_HH" > "$WORK/neg_hsg/integration/http-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hsg/integration/http-zero-libc/gate" > "$WORK/neg_hsg_trav.out"; then
  echo "ERR: gs_verify_http_suite_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_HTTP_SUITE_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_vscode_suite_gate.elf
mkdir -p "$WORK/neg_vsg/integration/vscode-zero-libc/gate"
cp -f "$REPO_ROOT/integration/vscode-zero-libc/gate/"* "$WORK/neg_vsg/integration/vscode-zero-libc/gate/"
chmod 0644 "$WORK/neg_vsg/integration/vscode-zero-libc/gate/vscode_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vsg/integration/vscode-zero-libc/gate" > "$WORK/neg_vsg_noexec.out"; then
  echo "ERR: gs_verify_vscode_suite_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_vsg/integration/vscode-zero-libc/gate/vscode_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_vsg/integration/vscode-zero-libc/gate/vscode_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vsg/integration/vscode-zero-libc/gate" > "$WORK/neg_vsg_tamper.out"; then
  echo "ERR: gs_verify_vscode_suite_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_vsg/integration/vscode-zero-libc/gate/vscode_suite_gate.elf"
chmod 0755 "$WORK/neg_vsg/integration/vscode-zero-libc/gate/vscode_suite_gate.elf"
SH_VH=$(sha256sum "$WORK/neg_vsg/integration/vscode-zero-libc/gate/vscode_suite_gate.elf" | cut -d' ' -f1)
printf '%s  vscode_suite_gate.elf\n' "$SH_VH" > "$WORK/neg_vsg/integration/vscode-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vsg/integration/vscode-zero-libc/gate" > "$WORK/neg_vsg_dyn.out"; then
  echo "ERR: gs_verify_vscode_suite_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_VH" > "$WORK/neg_vsg/integration/vscode-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vsg/integration/vscode-zero-libc/gate" > "$WORK/neg_vsg_trav.out"; then
  echo "ERR: gs_verify_vscode_suite_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_VSCODE_SUITE_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_master_suites_gate.elf
mkdir -p "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate"
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/master-suites-gate/"* "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/"
chmod 0644 "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/gs_master_suites_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate" > "$WORK/neg_msg_noexec.out"; then
  echo "ERR: gs_verify_master_suites_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/gs_master_suites_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/gs_master_suites_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate" > "$WORK/neg_msg_tamper.out"; then
  echo "ERR: gs_verify_master_suites_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/gs_master_suites_gate.elf"
chmod 0755 "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/gs_master_suites_gate.elf"
SH_MH=$(sha256sum "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/gs_master_suites_gate.elf" | cut -d' ' -f1)
printf '%s  gs_master_suites_gate.elf\n' "$SH_MH" > "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate" > "$WORK/neg_msg_dyn.out"; then
  echo "ERR: gs_verify_master_suites_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_MH" > "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_msg/selfhost-pure-gs/gates/master-suites-gate" > "$WORK/neg_msg_trav.out"; then
  echo "ERR: gs_verify_master_suites_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_MASTER_SUITES_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_subsystems_gate.elf
mkdir -p "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate"
cp -f "$REPO_ROOT/selfhost-pure-gs/gates/subsystems-gate/"* "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/"
chmod 0644 "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/subsystems_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate" > "$WORK/neg_ssg_noexec.out"; then
  echo "ERR: gs_verify_subsystems_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/subsystems_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/subsystems_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate" > "$WORK/neg_ssg_tamper.out"; then
  echo "ERR: gs_verify_subsystems_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/subsystems_suite_gate.elf"
chmod 0755 "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/subsystems_suite_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/subsystems_suite_gate.elf" | cut -d' ' -f1)
printf '%s  subsystems_suite_gate.elf\n' "$SH_SH" > "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate" > "$WORK/neg_ssg_dyn.out"; then
  echo "ERR: gs_verify_subsystems_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ssg/selfhost-pure-gs/gates/subsystems-gate" > "$WORK/neg_ssg_trav.out"; then
  echo "ERR: gs_verify_subsystems_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SUBSYSTEMS_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_src_adapters_gate.elf
mkdir -p "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate"
cp -f "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/gate/"* "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/"
chmod 0644 "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate" > "$WORK/neg_sag_noexec.out"; then
  echo "ERR: gs_verify_src_adapters_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate" > "$WORK/neg_sag_tamper.out"; then
  echo "ERR: gs_verify_src_adapters_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.elf"
chmod 0755 "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.elf" | cut -d' ' -f1)
printf '%s  src_adapters_suite_gate.elf\n' "$SH_SH" > "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate" > "$WORK/neg_sag_dyn.out"; then
  echo "ERR: gs_verify_src_adapters_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sag/integration/src-adapters-stdlib-zero-libc/gate" > "$WORK/neg_sag_trav.out"; then
  echo "ERR: gs_verify_src_adapters_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SRC_ADAPTERS_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_greenchat_suite_gate.elf
mkdir -p "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate"
cp -f "$REPO_ROOT/integration/greenchat-zero-libc/gate/"* "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/"
chmod 0644 "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/greenchat_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate" > "$WORK/neg_gcsg_noexec.out"; then
  echo "ERR: gs_verify_greenchat_suite_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/greenchat_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/greenchat_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate" > "$WORK/neg_gcsg_tamper.out"; then
  echo "ERR: gs_verify_greenchat_suite_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/greenchat_suite_gate.elf"
chmod 0755 "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/greenchat_suite_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/greenchat_suite_gate.elf" | cut -d' ' -f1)
printf '%s  greenchat_suite_gate.elf\n' "$SH_SH" > "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate" > "$WORK/neg_gcsg_dyn.out"; then
  echo "ERR: gs_verify_greenchat_suite_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcsg/integration/greenchat-zero-libc/gate" > "$WORK/neg_gcsg_trav.out"; then
  echo "ERR: gs_verify_greenchat_suite_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_GREENCHAT_SUITE_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_native_extra_gate.elf
mkdir -p "$WORK/neg_neg/integration/native-extra-zero-libc/gate"
cp -f "$REPO_ROOT/integration/native-extra-zero-libc/gate/"* "$WORK/neg_neg/integration/native-extra-zero-libc/gate/"
chmod 0644 "$WORK/neg_neg/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_neg/integration/native-extra-zero-libc/gate" > "$WORK/neg_neg_noexec.out"; then
  echo "ERR: gs_verify_native_extra_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_neg/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_neg/integration/native-extra-zero-libc/gate/native_extra_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_neg/integration/native-extra-zero-libc/gate" > "$WORK/neg_neg_tamper.out"; then
  echo "ERR: gs_verify_native_extra_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_neg/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf"
chmod 0755 "$WORK/neg_neg/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_neg/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf" | cut -d' ' -f1)
printf '%s  native_extra_suite_gate.elf\n' "$SH_SH" > "$WORK/neg_neg/integration/native-extra-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_neg/integration/native-extra-zero-libc/gate" > "$WORK/neg_neg_dyn.out"; then
  echo "ERR: gs_verify_native_extra_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_neg/integration/native-extra-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_neg/integration/native-extra-zero-libc/gate" > "$WORK/neg_neg_trav.out"; then
  echo "ERR: gs_verify_native_extra_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_NATIVE_EXTRA_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_apps_zero_libc.elf
mkdir -p "$WORK/neg_azl/integration/apps-zero-libc"
cp -f "$REPO_ROOT/integration/apps-zero-libc/"* "$WORK/neg_azl/integration/apps-zero-libc/"
chmod 0644 "$WORK/neg_azl/integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_azl/integration/apps-zero-libc" > "$WORK/neg_azl_noexec.out"; then
  echo "ERR: gs_verify_apps_zero_libc expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_azl/integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf"
printf '/* tamper */\n' >> "$WORK/neg_azl/integration/apps-zero-libc/zero_rewrite_settlement_verifier.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_azl/integration/apps-zero-libc" > "$WORK/neg_azl_tamper.out"; then
  echo "ERR: gs_verify_apps_zero_libc expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_azl/integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf"
chmod 0755 "$WORK/neg_azl/integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf"
SH_SH=$(sha256sum "$WORK/neg_azl/integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf" | cut -d' ' -f1)
printf '%s  zero_rewrite_settlement_verifier.elf\n' "$SH_SH" > "$WORK/neg_azl/integration/apps-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_azl/integration/apps-zero-libc" > "$WORK/neg_azl_dyn.out"; then
  echo "ERR: gs_verify_apps_zero_libc expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_azl/integration/apps-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_azl/integration/apps-zero-libc" > "$WORK/neg_azl_trav.out"; then
  echo "ERR: gs_verify_apps_zero_libc expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_APPS_ZERO_LIBC_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_native_checkers.elf
mkdir -p "$WORK/neg_nc/integration/native-checkers-zero-libc"
cp -f "$REPO_ROOT/integration/native-checkers-zero-libc/"* "$WORK/neg_nc/integration/native-checkers-zero-libc/"
chmod 0644 "$WORK/neg_nc/integration/native-checkers-zero-libc/native_checkers_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nc/integration/native-checkers-zero-libc" > "$WORK/neg_nc_noexec.out"; then
  echo "ERR: gs_verify_native_checkers expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_nc/integration/native-checkers-zero-libc/native_checkers_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_nc/integration/native-checkers-zero-libc/native_checkers_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nc/integration/native-checkers-zero-libc" > "$WORK/neg_nc_tamper.out"; then
  echo "ERR: gs_verify_native_checkers expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_nc/integration/native-checkers-zero-libc/native_checkers_suite_gate.elf"
chmod 0755 "$WORK/neg_nc/integration/native-checkers-zero-libc/native_checkers_suite_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_nc/integration/native-checkers-zero-libc/native_checkers_suite_gate.elf" | cut -d' ' -f1)
printf '%s  native_checkers_suite_gate.elf\n' "$SH_SH" > "$WORK/neg_nc/integration/native-checkers-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nc/integration/native-checkers-zero-libc" > "$WORK/neg_nc_dyn.out"; then
  echo "ERR: gs_verify_native_checkers expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_nc/integration/native-checkers-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nc/integration/native-checkers-zero-libc" > "$WORK/neg_nc_trav.out"; then
  echo "ERR: gs_verify_native_checkers expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_NATIVE_CHECKERS_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_core_tests_gate.elf
mkdir -p "$WORK/neg_ctg/test/zero-libc-core-suites/gate"
cp -f "$REPO_ROOT/test/zero-libc-core-suites/gate/"* "$WORK/neg_ctg/test/zero-libc-core-suites/gate/"
chmod 0644 "$WORK/neg_ctg/test/zero-libc-core-suites/gate/core_tests_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ctg/test/zero-libc-core-suites/gate" > "$WORK/neg_ctg_noexec.out"; then
  echo "ERR: gs_verify_core_tests_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_ctg/test/zero-libc-core-suites/gate/core_tests_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_ctg/test/zero-libc-core-suites/gate/core_tests_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ctg/test/zero-libc-core-suites/gate" > "$WORK/neg_ctg_tamper.out"; then
  echo "ERR: gs_verify_core_tests_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_ctg/test/zero-libc-core-suites/gate/core_tests_suite_gate.elf"
chmod 0755 "$WORK/neg_ctg/test/zero-libc-core-suites/gate/core_tests_suite_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_ctg/test/zero-libc-core-suites/gate/core_tests_suite_gate.elf" | cut -d' ' -f1)
printf '%s  core_tests_suite_gate.elf\n' "$SH_SH" > "$WORK/neg_ctg/test/zero-libc-core-suites/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ctg/test/zero-libc-core-suites/gate" > "$WORK/neg_ctg_dyn.out"; then
  echo "ERR: gs_verify_core_tests_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_ctg/test/zero-libc-core-suites/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_ctg/test/zero-libc-core-suites/gate" > "$WORK/neg_ctg_trav.out"; then
  echo "ERR: gs_verify_core_tests_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_CORE_TESTS_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_myvpn_integration.elf
mkdir -p "$WORK/neg_mv/integration/myvpn"
cp -rf "$REPO_ROOT/integration/myvpn/"* "$WORK/neg_mv/integration/myvpn/"
chmod 0644 "$WORK/neg_mv/integration/myvpn/myvpn_path_selector_core.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_mv/integration/myvpn" > "$WORK/neg_mv_noexec.out"; then
  echo "ERR: gs_verify_myvpn_integration expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_mv/integration/myvpn/myvpn_path_selector_core.elf"
printf '// tamper\n' >> "$WORK/neg_mv/integration/myvpn/myvpn_path_selector_core.gs"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_mv/integration/myvpn" > "$WORK/neg_mv_tamper.out"; then
  echo "ERR: gs_verify_myvpn_integration expected exit 1 on tampered .gs" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_mv/integration/myvpn/myvpn_path_selector_core.elf"
chmod 0755 "$WORK/neg_mv/integration/myvpn/myvpn_path_selector_core.elf"
SH_SH=$(sha256sum "$WORK/neg_mv/integration/myvpn/myvpn_path_selector_core.elf" | cut -d' ' -f1)
printf '%s  myvpn_path_selector_core.elf\n' "$SH_SH" > "$WORK/neg_mv/integration/myvpn/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_mv/integration/myvpn" > "$WORK/neg_mv_dyn.out"; then
  echo "ERR: gs_verify_myvpn_integration expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_mv/integration/myvpn/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_mv/integration/myvpn" > "$WORK/neg_mv_trav.out"; then
  echo "ERR: gs_verify_myvpn_integration expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_MYVPN_INTEGRATION_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_vscode_zero_libc.elf
mkdir -p "$WORK/neg_vzl/integration/vscode-zero-libc"
cp -rf "$REPO_ROOT/integration/vscode-zero-libc/"* "$WORK/neg_vzl/integration/vscode-zero-libc/"
chmod 0644 "$WORK/neg_vzl/integration/vscode-zero-libc/gs_vscode_view_guard.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vzl/integration/vscode-zero-libc" > "$WORK/neg_vzl_noexec.out"; then
  echo "ERR: gs_verify_vscode_zero_libc expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_vzl/integration/vscode-zero-libc/gs_vscode_view_guard.elf"
printf '/* tamper */\n' >> "$WORK/neg_vzl/integration/vscode-zero-libc/gs_vscode_view_guard.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vzl/integration/vscode-zero-libc" > "$WORK/neg_vzl_tamper.out"; then
  echo "ERR: gs_verify_vscode_zero_libc expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_vzl/integration/vscode-zero-libc/gs_vscode_view_guard.elf"
chmod 0755 "$WORK/neg_vzl/integration/vscode-zero-libc/gs_vscode_view_guard.elf"
SH_SH=$(sha256sum "$WORK/neg_vzl/integration/vscode-zero-libc/gs_vscode_view_guard.elf" | cut -d' ' -f1)
printf '%s  gs_vscode_view_guard.elf\n' "$SH_SH" > "$WORK/neg_vzl/integration/vscode-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vzl/integration/vscode-zero-libc" > "$WORK/neg_vzl_dyn.out"; then
  echo "ERR: gs_verify_vscode_zero_libc expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_vzl/integration/vscode-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_vzl/integration/vscode-zero-libc" > "$WORK/neg_vzl_trav.out"; then
  echo "ERR: gs_verify_vscode_zero_libc expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_VSCODE_ZERO_LIBC_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_src_adapters_root.elf
mkdir -p "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc"
cp -rf "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/"* "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/"
chmod 0644 "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc" > "$WORK/neg_sar_noexec.out"; then
  echo "ERR: gs_verify_src_adapters_root expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf"
printf '/* tamper */\\n' >> "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc" > "$WORK/neg_sar_tamper.out"; then
  echo "ERR: gs_verify_src_adapters_root expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf"
chmod 0755 "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf" | cut -d' ' -f1)
printf '%s  stdlib_targets_gate.elf\n' "$SH_SH" > "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc" > "$WORK/neg_sar_dyn.out"; then
  echo "ERR: gs_verify_src_adapters_root expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sar/integration/src-adapters-stdlib-zero-libc" > "$WORK/neg_sar_trav.out"; then
  echo "ERR: gs_verify_src_adapters_root expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SRC_ADAPTERS_ROOT_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_slteshka.elf
mkdir -p "$WORK/neg_slt/integration/slteshka"
cp -rf "$REPO_ROOT/integration/slteshka/"* "$WORK/neg_slt/integration/slteshka/"
chmod 0644 "$WORK/neg_slt/integration/slteshka/slteshka_security_engine.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_slt/integration/slteshka" > "$WORK/neg_slt_noexec.out"; then
  echo "ERR: gs_verify_slteshka expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_slt/integration/slteshka/slteshka_security_engine.elf"
printf '// tamper\n' >> "$WORK/neg_slt/integration/slteshka/slteshka_security_engine_v102.gs"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_slt/integration/slteshka" > "$WORK/neg_slt_tamper.out"; then
  echo "ERR: gs_verify_slteshka expected exit 1 on tampered .gs" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_slt/integration/slteshka/slteshka_security_engine.elf"
chmod 0755 "$WORK/neg_slt/integration/slteshka/slteshka_security_engine.elf"
SH_SH=$(sha256sum "$WORK/neg_slt/integration/slteshka/slteshka_security_engine.elf" | cut -d' ' -f1)
printf '%s  slteshka_security_engine.elf\n' "$SH_SH" > "$WORK/neg_slt/integration/slteshka/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_slt/integration/slteshka" > "$WORK/neg_slt_dyn.out"; then
  echo "ERR: gs_verify_slteshka expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_slt/integration/slteshka/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_slt/integration/slteshka" > "$WORK/neg_slt_trav.out"; then
  echo "ERR: gs_verify_slteshka expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SLTESHKA_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_http_wire.elf
mkdir -p "$WORK/neg_hw/integration/native-http-wire-zero-libc"
cp -rf "$REPO_ROOT/integration/native-http-wire-zero-libc/"* "$WORK/neg_hw/integration/native-http-wire-zero-libc/"
chmod 0644 "$WORK/neg_hw/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hw/integration/native-http-wire-zero-libc" > "$WORK/neg_hw_noexec.out"; then
  echo "ERR: gs_verify_http_wire expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_hw/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf"
printf '/* tamper */\n' >> "$WORK/neg_hw/integration/native-http-wire-zero-libc/gs_http1_wire_codec.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hw/integration/native-http-wire-zero-libc" > "$WORK/neg_hw_tamper.out"; then
  echo "ERR: gs_verify_http_wire expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_hw/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf"
chmod 0755 "$WORK/neg_hw/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf"
SH_SH=$(sha256sum "$WORK/neg_hw/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf" | cut -d' ' -f1)
printf '%s  gs_http1_wire_codec.elf\n' "$SH_SH" > "$WORK/neg_hw/integration/native-http-wire-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hw/integration/native-http-wire-zero-libc" > "$WORK/neg_hw_dyn.out"; then
  echo "ERR: gs_verify_http_wire expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_hw/integration/native-http-wire-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hw/integration/native-http-wire-zero-libc" > "$WORK/neg_hw_trav.out"; then
  echo "ERR: gs_verify_http_wire expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_HTTP_WIRE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_native_json.elf
mkdir -p "$WORK/neg_nj/integration/native-json-zero-libc"
cp -rf "$REPO_ROOT/integration/native-json-zero-libc/"* "$WORK/neg_nj/integration/native-json-zero-libc/"
chmod 0644 "$WORK/neg_nj/integration/native-json-zero-libc/native_formula_wire_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nj/integration/native-json-zero-libc" > "$WORK/neg_nj_noexec.out"; then
  echo "ERR: gs_verify_native_json expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_nj/integration/native-json-zero-libc/native_formula_wire_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_nj/integration/native-json-zero-libc/native_formula_wire_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nj/integration/native-json-zero-libc" > "$WORK/neg_nj_tamper.out"; then
  echo "ERR: gs_verify_native_json expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_nj/integration/native-json-zero-libc/native_formula_wire_gate.elf"
chmod 0755 "$WORK/neg_nj/integration/native-json-zero-libc/native_formula_wire_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_nj/integration/native-json-zero-libc/native_formula_wire_gate.elf" | cut -d' ' -f1)
printf '%s  native_formula_wire_gate.elf\n' "$SH_SH" > "$WORK/neg_nj/integration/native-json-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nj/integration/native-json-zero-libc" > "$WORK/neg_nj_dyn.out"; then
  echo "ERR: gs_verify_native_json expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_nj/integration/native-json-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nj/integration/native-json-zero-libc" > "$WORK/neg_nj_trav.out"; then
  echo "ERR: gs_verify_native_json expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_NATIVE_JSON_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_http_wallet.elf
mkdir -p "$WORK/neg_hwl/integration/http/zero-libc"
cp -rf "$REPO_ROOT/integration/http/zero-libc/"* "$WORK/neg_hwl/integration/http/zero-libc/"
chmod 0644 "$WORK/neg_hwl/integration/http/zero-libc/gs_http_wallet_client.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hwl/integration/http/zero-libc" > "$WORK/neg_hwl_noexec.out"; then
  echo "ERR: gs_verify_http_wallet expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_hwl/integration/http/zero-libc/gs_http_wallet_client.elf"
printf '// tamper\n' >> "$WORK/neg_hwl/integration/http/zero-libc/gs_http_wallet_client.gs"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hwl/integration/http/zero-libc" > "$WORK/neg_hwl_tamper.out"; then
  echo "ERR: gs_verify_http_wallet expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_hwl/integration/http/zero-libc/gs_http_wallet_client.elf"
chmod 0755 "$WORK/neg_hwl/integration/http/zero-libc/gs_http_wallet_client.elf"
SH_SH=$(sha256sum "$WORK/neg_hwl/integration/http/zero-libc/gs_http_wallet_client.elf" | cut -d' ' -f1)
printf '%s  gs_http_wallet_client.elf\n' "$SH_SH" > "$WORK/neg_hwl/integration/http/zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hwl/integration/http/zero-libc" > "$WORK/neg_hwl_dyn.out"; then
  echo "ERR: gs_verify_http_wallet expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_hwl/integration/http/zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hwl/integration/http/zero-libc" > "$WORK/neg_hwl_trav.out"; then
  echo "ERR: gs_verify_http_wallet expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_HTTP_WALLET_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_om_policy.elf
mkdir -p "$WORK/neg_omp/integration/office-managers/zero-libc"
cp -rf "$REPO_ROOT/integration/office-managers/zero-libc/"* "$WORK/neg_omp/integration/office-managers/zero-libc/"
chmod 0644 "$WORK/neg_omp/integration/office-managers/zero-libc/om_policy_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omp/integration/office-managers/zero-libc" > "$WORK/neg_omp_noexec.out"; then
  echo "ERR: gs_verify_om_policy expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_omp/integration/office-managers/zero-libc/om_policy_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_omp/integration/office-managers/zero-libc/om_policy_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omp/integration/office-managers/zero-libc" > "$WORK/neg_omp_tamper.out"; then
  echo "ERR: gs_verify_om_policy expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_omp/integration/office-managers/zero-libc/om_policy_gate.elf"
chmod 0755 "$WORK/neg_omp/integration/office-managers/zero-libc/om_policy_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_omp/integration/office-managers/zero-libc/om_policy_gate.elf" | cut -d' ' -f1)
printf '%s  om_policy_gate.elf\n' "$SH_SH" > "$WORK/neg_omp/integration/office-managers/zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omp/integration/office-managers/zero-libc" > "$WORK/neg_omp_dyn.out"; then
  echo "ERR: gs_verify_om_policy expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_omp/integration/office-managers/zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_omp/integration/office-managers/zero-libc" > "$WORK/neg_omp_trav.out"; then
  echo "ERR: gs_verify_om_policy expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_OM_POLICY_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_greenchat_standalone.elf
mkdir -p "$WORK/neg_gcs/integration/greenchat-standalone"
cp -rf "$REPO_ROOT/integration/greenchat-standalone/"* "$WORK/neg_gcs/integration/greenchat-standalone/"
chmod 0644 "$WORK/neg_gcs/integration/greenchat-standalone/gc_evm_recent_tip_proof_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcs/integration/greenchat-standalone" > "$WORK/neg_gcs_noexec.out"; then
  echo "ERR: gs_verify_greenchat_standalone expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_gcs/integration/greenchat-standalone/gc_evm_recent_tip_proof_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_gcs/integration/greenchat-standalone/gc_evm_recent_tip_proof_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcs/integration/greenchat-standalone" > "$WORK/neg_gcs_tamper.out"; then
  echo "ERR: gs_verify_greenchat_standalone expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_gcs/integration/greenchat-standalone/gc_evm_recent_tip_proof_gate.elf"
chmod 0755 "$WORK/neg_gcs/integration/greenchat-standalone/gc_evm_recent_tip_proof_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_gcs/integration/greenchat-standalone/gc_evm_recent_tip_proof_gate.elf" | cut -d' ' -f1)
printf '%s  gc_evm_recent_tip_proof_gate.elf\n' "$SH_SH" > "$WORK/neg_gcs/integration/greenchat-standalone/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcs/integration/greenchat-standalone" > "$WORK/neg_gcs_dyn.out"; then
  echo "ERR: gs_verify_greenchat_standalone expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_gcs/integration/greenchat-standalone/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcs/integration/greenchat-standalone" > "$WORK/neg_gcs_trav.out"; then
  echo "ERR: gs_verify_greenchat_standalone expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_GREENCHAT_STANDALONE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_greenchat_mjs_gate.elf
mkdir -p "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate"
cp -rf "$REPO_ROOT/integration/greenchat-mjs-zero-libc/gate/"* "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/"
chmod 0644 "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate" > "$WORK/neg_gcmg_noexec.out"; then
  echo "ERR: gs_verify_greenchat_mjs_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate" > "$WORK/neg_gcmg_tamper.out"; then
  echo "ERR: gs_verify_greenchat_mjs_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.elf"
chmod 0755 "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.elf" | cut -d' ' -f1)
printf '%s  greenchat_mjs_suite_gate.elf\n' "$SH_SH" > "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate" > "$WORK/neg_gcmg_dyn.out"; then
  echo "ERR: gs_verify_greenchat_mjs_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gcmg/integration/greenchat-mjs-zero-libc/gate" > "$WORK/neg_gcmg_trav.out"; then
  echo "ERR: gs_verify_greenchat_mjs_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_GREENCHAT_MJS_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_native_json_stream.elf
mkdir -p "$WORK/neg_njs/integration/native-json-zero-libc/stream"
cp -rf "$REPO_ROOT/integration/native-json-zero-libc/stream/"* "$WORK/neg_njs/integration/native-json-zero-libc/stream/"
chmod 0644 "$WORK/neg_njs/integration/native-json-zero-libc/stream/native_json_stream.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_njs/integration/native-json-zero-libc/stream" > "$WORK/neg_njs_noexec.out"; then
  echo "ERR: gs_verify_native_json_stream expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_njs/integration/native-json-zero-libc/stream/native_json_stream.elf"
printf '/* tamper */\n' >> "$WORK/neg_njs/integration/native-json-zero-libc/stream/native_json_stream.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_njs/integration/native-json-zero-libc/stream" > "$WORK/neg_njs_tamper.out"; then
  echo "ERR: gs_verify_native_json_stream expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_njs/integration/native-json-zero-libc/stream/native_json_stream.elf"
chmod 0755 "$WORK/neg_njs/integration/native-json-zero-libc/stream/native_json_stream.elf"
SH_SH=$(sha256sum "$WORK/neg_njs/integration/native-json-zero-libc/stream/native_json_stream.elf" | cut -d' ' -f1)
printf '%s  native_json_stream.elf\n' "$SH_SH" > "$WORK/neg_njs/integration/native-json-zero-libc/stream/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_njs/integration/native-json-zero-libc/stream" > "$WORK/neg_njs_dyn.out"; then
  echo "ERR: gs_verify_native_json_stream expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_njs/integration/native-json-zero-libc/stream/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_njs/integration/native-json-zero-libc/stream" > "$WORK/neg_njs_trav.out"; then
  echo "ERR: gs_verify_native_json_stream expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_NATIVE_JSON_STREAM_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_src_adapters_phase2.elf
mkdir -p "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2"
cp -rf "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase2/"* "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/"
chmod 0644 "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/http_method_shape_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2" > "$WORK/neg_sap2_noexec.out"; then
  echo "ERR: gs_verify_src_adapters_phase2 expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/http_method_shape_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/http_method_shape_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2" > "$WORK/neg_sap2_tamper.out"; then
  echo "ERR: gs_verify_src_adapters_phase2 expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/http_method_shape_gate.elf"
chmod 0755 "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/http_method_shape_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/http_method_shape_gate.elf" | cut -d' ' -f1)
printf '%s  http_method_shape_gate.elf\n' "$SH_SH" > "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2" > "$WORK/neg_sap2_dyn.out"; then
  echo "ERR: gs_verify_src_adapters_phase2 expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap2/integration/src-adapters-stdlib-zero-libc/phase2" > "$WORK/neg_sap2_trav.out"; then
  echo "ERR: gs_verify_src_adapters_phase2 expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SRC_ADAPTERS_PHASE2_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_src_adapters_phase3.elf
mkdir -p "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3"
cp -rf "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase3/"* "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/"
chmod 0644 "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/ts_type_scanner_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3" > "$WORK/neg_sap3_noexec.out"; then
  echo "ERR: gs_verify_src_adapters_phase3 expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/ts_type_scanner_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/ts_type_scanner_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3" > "$WORK/neg_sap3_tamper.out"; then
  echo "ERR: gs_verify_src_adapters_phase3 expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/ts_type_scanner_gate.elf"
chmod 0755 "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/ts_type_scanner_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/ts_type_scanner_gate.elf" | cut -d' ' -f1)
printf '%s  ts_type_scanner_gate.elf\n' "$SH_SH" > "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3" > "$WORK/neg_sap3_dyn.out"; then
  echo "ERR: gs_verify_src_adapters_phase3 expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap3/integration/src-adapters-stdlib-zero-libc/phase3" > "$WORK/neg_sap3_trav.out"; then
  echo "ERR: gs_verify_src_adapters_phase3 expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SRC_ADAPTERS_PHASE3_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_src_adapters_phase4.elf
mkdir -p "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4"
cp -rf "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase4/"* "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/"
chmod 0644 "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/migration_proof_op_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4" > "$WORK/neg_sap4_noexec.out"; then
  echo "ERR: gs_verify_src_adapters_phase4 expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/migration_proof_op_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/migration_proof_op_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4" > "$WORK/neg_sap4_tamper.out"; then
  echo "ERR: gs_verify_src_adapters_phase4 expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/migration_proof_op_gate.elf"
chmod 0755 "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/migration_proof_op_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/migration_proof_op_gate.elf" | cut -d' ' -f1)
printf '%s  migration_proof_op_gate.elf\n' "$SH_SH" > "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4" > "$WORK/neg_sap4_dyn.out"; then
  echo "ERR: gs_verify_src_adapters_phase4 expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap4/integration/src-adapters-stdlib-zero-libc/phase4" > "$WORK/neg_sap4_trav.out"; then
  echo "ERR: gs_verify_src_adapters_phase4 expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SRC_ADAPTERS_PHASE4_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_src_adapters_phase5.elf
mkdir -p "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5"
cp -rf "$REPO_ROOT/integration/src-adapters-stdlib-zero-libc/phase5/"* "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/"
chmod 0644 "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/diag_reuse_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5" > "$WORK/neg_sap5_noexec.out"; then
  echo "ERR: gs_verify_src_adapters_phase5 expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/diag_reuse_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/diag_reuse_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5" > "$WORK/neg_sap5_tamper.out"; then
  echo "ERR: gs_verify_src_adapters_phase5 expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/diag_reuse_gate.elf"
chmod 0755 "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/diag_reuse_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/diag_reuse_gate.elf" | cut -d' ' -f1)
printf '%s  diag_reuse_gate.elf\n' "$SH_SH" > "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5" > "$WORK/neg_sap5_dyn.out"; then
  echo "ERR: gs_verify_src_adapters_phase5 expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_sap5/integration/src-adapters-stdlib-zero-libc/phase5" > "$WORK/neg_sap5_trav.out"; then
  echo "ERR: gs_verify_src_adapters_phase5 expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_SRC_ADAPTERS_PHASE5_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_http_gc_batch2.elf
mkdir -p "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2"
cp -rf "$REPO_ROOT/integration/http-zero-libc/gc-batch2/"* "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/"
chmod 0644 "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/gs_gc_batch2_validators.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2" > "$WORK/neg_hgcb2_noexec.out"; then
  echo "ERR: gs_verify_http_gc_batch2 expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/gs_gc_batch2_validators.elf"
printf '/* tamper */\n' >> "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/gs_gc_batch2_validators.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2" > "$WORK/neg_hgcb2_tamper.out"; then
  echo "ERR: gs_verify_http_gc_batch2 expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/gs_gc_batch2_validators.elf"
chmod 0755 "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/gs_gc_batch2_validators.elf"
SH_SH=$(sha256sum "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/gs_gc_batch2_validators.elf" | cut -d' ' -f1)
printf '%s  gs_gc_batch2_validators.elf\n' "$SH_SH" > "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2" > "$WORK/neg_hgcb2_dyn.out"; then
  echo "ERR: gs_verify_http_gc_batch2 expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb2/integration/http-zero-libc/gc-batch2" > "$WORK/neg_hgcb2_trav.out"; then
  echo "ERR: gs_verify_http_gc_batch2 expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_HTTP_GC_BATCH2_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_http_gc_batch3.elf
mkdir -p "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3"
cp -rf "$REPO_ROOT/integration/http-zero-libc/gc-batch3/"* "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/"
chmod 0644 "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/gs_gc_batch3_validators.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3" > "$WORK/neg_hgcb3_noexec.out"; then
  echo "ERR: gs_verify_http_gc_batch3 expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/gs_gc_batch3_validators.elf"
printf '/* tamper */\n' >> "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/gs_gc_batch3_validators.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3" > "$WORK/neg_hgcb3_tamper.out"; then
  echo "ERR: gs_verify_http_gc_batch3 expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/gs_gc_batch3_validators.elf"
chmod 0755 "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/gs_gc_batch3_validators.elf"
SH_SH=$(sha256sum "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/gs_gc_batch3_validators.elf" | cut -d' ' -f1)
printf '%s  gs_gc_batch3_validators.elf\n' "$SH_SH" > "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3" > "$WORK/neg_hgcb3_dyn.out"; then
  echo "ERR: gs_verify_http_gc_batch3 expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_hgcb3/integration/http-zero-libc/gc-batch3" > "$WORK/neg_hgcb3_trav.out"; then
  echo "ERR: gs_verify_http_gc_batch3 expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_HTTP_GC_BATCH3_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_agentic_arena.elf
mkdir -p "$WORK/neg_aa/integration/agentic-arena"
cp -rf "$REPO_ROOT/integration/agentic-arena/"* "$WORK/neg_aa/integration/agentic-arena/"
chmod 0644 "$WORK/neg_aa/integration/agentic-arena/gs_arena_dedup_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_aa/integration/agentic-arena" > "$WORK/neg_aa_noexec.out"; then
  echo "ERR: gs_verify_agentic_arena expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_aa/integration/agentic-arena/gs_arena_dedup_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_aa/integration/agentic-arena/gs_arena_dedup_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_aa/integration/agentic-arena" > "$WORK/neg_aa_tamper.out"; then
  echo "ERR: gs_verify_agentic_arena expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_aa/integration/agentic-arena/gs_arena_dedup_gate.elf"
chmod 0755 "$WORK/neg_aa/integration/agentic-arena/gs_arena_dedup_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_aa/integration/agentic-arena/gs_arena_dedup_gate.elf" | cut -d' ' -f1)
printf '%s  gs_arena_dedup_gate.elf\n' "$SH_SH" > "$WORK/neg_aa/integration/agentic-arena/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_aa/integration/agentic-arena" > "$WORK/neg_aa_dyn.out"; then
  echo "ERR: gs_verify_agentic_arena expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_aa/integration/agentic-arena/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_aa/integration/agentic-arena" > "$WORK/neg_aa_trav.out"; then
  echo "ERR: gs_verify_agentic_arena expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_AGENTIC_ARENA_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_native_bench.elf
mkdir -p "$WORK/neg_nb/integration/native-bench-zero-libc"
cp -rf "$REPO_ROOT/integration/native-bench-zero-libc/"* "$WORK/neg_nb/integration/native-bench-zero-libc/"
chmod 0644 "$WORK/neg_nb/integration/native-bench-zero-libc/bench_machine.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nb/integration/native-bench-zero-libc" > "$WORK/neg_nb_noexec.out"; then
  echo "ERR: gs_verify_native_bench expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_nb/integration/native-bench-zero-libc/bench_machine.elf"
printf '/* tamper */\n' >> "$WORK/neg_nb/integration/native-bench-zero-libc/bench_machine.gs"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nb/integration/native-bench-zero-libc" > "$WORK/neg_nb_tamper.out"; then
  echo "ERR: gs_verify_native_bench expected exit 1 on tampered .gs" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_nb/integration/native-bench-zero-libc/bench_machine.elf"
chmod 0755 "$WORK/neg_nb/integration/native-bench-zero-libc/bench_machine.elf"
SH_SH=$(sha256sum "$WORK/neg_nb/integration/native-bench-zero-libc/bench_machine.elf" | cut -d' ' -f1)
printf '%s  bench_machine.elf\n' "$SH_SH" > "$WORK/neg_nb/integration/native-bench-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nb/integration/native-bench-zero-libc" > "$WORK/neg_nb_dyn.out"; then
  echo "ERR: gs_verify_native_bench expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_nb/integration/native-bench-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nb/integration/native-bench-zero-libc" > "$WORK/neg_nb_trav.out"; then
  echo "ERR: gs_verify_native_bench expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_NATIVE_BENCH_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_gso_cache.elf
mkdir -p "$WORK/neg_gso/integration/gso-cache-zero-libc"
cp -rf "$REPO_ROOT/integration/gso-cache-zero-libc/"* "$WORK/neg_gso/integration/gso-cache-zero-libc/"
chmod 0644 "$WORK/neg_gso/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gso/integration/gso-cache-zero-libc" > "$WORK/neg_gso_noexec.out"; then
  echo "ERR: gs_verify_gso_cache expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_gso/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf"
printf '/* tamper */\n' >> "$WORK/neg_gso/integration/gso-cache-zero-libc/gs_gso_cache_gate.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gso/integration/gso-cache-zero-libc" > "$WORK/neg_gso_tamper.out"; then
  echo "ERR: gs_verify_gso_cache expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_gso/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf"
chmod 0755 "$WORK/neg_gso/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf"
SH_SH=$(sha256sum "$WORK/neg_gso/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf" | cut -d' ' -f1)
printf '%s  gs_gso_cache_gate.elf\n' "$SH_SH" > "$WORK/neg_gso/integration/gso-cache-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gso/integration/gso-cache-zero-libc" > "$WORK/neg_gso_dyn.out"; then
  echo "ERR: gs_verify_gso_cache expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_gso/integration/gso-cache-zero-libc/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_gso/integration/gso-cache-zero-libc" > "$WORK/neg_gso_trav.out"; then
  echo "ERR: gs_verify_gso_cache expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_GSO_CACHE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_all_trees_master.elf
mkdir -p "$WORK/neg_atm/integration/all-trees-master-gate"
cp -rf "$REPO_ROOT/integration/all-trees-master-gate/"* "$WORK/neg_atm/integration/all-trees-master-gate/"
chmod 0644 "$WORK/neg_atm/integration/all-trees-master-gate/gs_all_trees_master_gate_v7.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --root "$WORK/neg_atm" > "$WORK/neg_atm_noexec.out"; then
  echo "ERR: gs_verify_all_trees_master expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_atm/integration/all-trees-master-gate/gs_all_trees_master_gate_v7.elf"
printf '/* tamper */\n' >> "$WORK/neg_atm/integration/all-trees-master-gate/gs_all_trees_master_gate_v7.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --root "$WORK/neg_atm" > "$WORK/neg_atm_tamper.out"; then
  echo "ERR: gs_verify_all_trees_master expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_atm/integration/all-trees-master-gate/gs_all_trees_master_gate_v7.elf"
chmod 0755 "$WORK/neg_atm/integration/all-trees-master-gate/gs_all_trees_master_gate_v7.elf"
SH_SH=$(sha256sum "$WORK/neg_atm/integration/all-trees-master-gate/gs_all_trees_master_gate_v7.elf" | cut -d' ' -f1)
printf '%s  gs_all_trees_master_gate_v7.elf\n' "$SH_SH" > "$WORK/neg_atm/integration/all-trees-master-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --root "$WORK/neg_atm" > "$WORK/neg_atm_dyn.out"; then
  echo "ERR: gs_verify_all_trees_master expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_atm/integration/all-trees-master-gate/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --root "$WORK/neg_atm" > "$WORK/neg_atm_trav.out"; then
  echo "ERR: gs_verify_all_trees_master expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_ALL_TREES_MASTER_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_nak_v2_gate.elf
mkdir -p "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2"
cp -rf "$REPO_ROOT/selfhost-pure-gs/gates/native-authoring-kernel-v2/"* "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/"
chmod 0644 "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2" > "$WORK/neg_nak2_noexec.out"; then
  echo "ERR: gs_verify_nak_v2_gate expected exit 1 on non-exec elf" >&2; exit 1
fi
chmod 0755 "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf"
printf '/* tamper */\n' >> "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.c"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2" > "$WORK/neg_nak2_tamper.out"; then
  echo "ERR: gs_verify_nak_v2_gate expected exit 1 on tampered .c" >&2; exit 1
fi
cp -f /bin/sh "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf"
chmod 0755 "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf"
SH_SH=$(sha256sum "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf" | cut -d' ' -f1)
printf '%s  gs_native_authoring_core.elf\n' "$SH_SH" > "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2" > "$WORK/neg_nak2_dyn.out"; then
  echo "ERR: gs_verify_nak_v2_gate expected exit 1 on dynamic ELF" >&2; exit 1
fi
printf '%s  ../escape.elf\n' "$SH_SH" > "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2/SHA256SUMS"
if env -i PATH="" "$WORK/gs_verify_all_trees_master.elf" --dir "$WORK/neg_nak2/selfhost-pure-gs/gates/native-authoring-kernel-v2" > "$WORK/neg_nak2_trav.out"; then
  echo "ERR: gs_verify_nak_v2_gate expected exit 1 on path traversal" >&2; exit 1
fi
echo "NEG_NAK_V2_GATE_FAIL_CLOSED=4/4_PASS"

# Negative fail-closed tests for gs_verify_om_batch{3..7}.elf
for _spec in \
  "3:verify_resource_price_snapshot" \
  "4:verify_bank_economic_policy" \
  "5:verify_downward_gate" \
  "6:verify_contract_indexation" \
  "7:verify_tender_workload" \
  "8:verify_commercial_financing" \
  "9:verify_email_semantic_fence" \
  "10:verify_logistics_dialogue_state" \
  "11:verify_tender_tariff_revenue" \
  "12:verify_opportunity_policy" \
  "13:verify_provider_ref_policy" \
  "14:verify_carrier_dialogue_policy" \
  "15:verify_commercial_cargo_risk" \
  "16:verify_customer_counteroffer_policy" \
  "17:verify_messenger_identity_policy"; do
  _n="${_spec%%:*}"
  _b="${_spec#*:}"
  _wd="$WORK/neg_omb${_n}"
  _td="$_wd/integration/office-managers-zero-libc/batch${_n}"
  _bin="$DIR/gs_verify_om_batch${_n}.elf"
  mkdir -p "$_td"
  cp -rf "$REPO_ROOT/integration/office-managers-zero-libc/batch${_n}/"* "$_td/"
  chmod 0644 "$_td/${_b}.elf"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_noexec.out"; then
    echo "ERR: gs_verify_om_batch${_n} expected exit 1 on non-exec elf" >&2; exit 1
  fi
  chmod 0755 "$_td/${_b}.elf"
  printf '/* tamper */\n' >> "$_td/${_b}.c"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_tamper.out"; then
    echo "ERR: gs_verify_om_batch${_n} expected exit 1 on tampered .c" >&2; exit 1
  fi
  cp -f /bin/sh "$_td/${_b}.elf"
  chmod 0755 "$_td/${_b}.elf"
  SH_SH=$(sha256sum "$_td/${_b}.elf" | cut -d' ' -f1)
  printf '%s  %s.elf\n' "$SH_SH" "$_b" > "$_td/SHA256SUMS"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_dyn.out"; then
    echo "ERR: gs_verify_om_batch${_n} expected exit 1 on dynamic ELF" >&2; exit 1
  fi
  printf '%s  ../escape.elf\n' "$SH_SH" > "$_td/SHA256SUMS"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_trav.out"; then
    echo "ERR: gs_verify_om_batch${_n} expected exit 1 on path traversal" >&2; exit 1
  fi
  echo "NEG_OM_BATCH${_n}_FAIL_CLOSED=4/4_PASS"
done

# Negative fail-closed tests for Wave 3 O_NOFOLLOW verifiers (10 suites x 4/4)
for _spec in \
  "om_batch2:integration/office-managers-zero-libc/batch2:verify_tax_fx_basis" \
  "om_batch18:integration/office-managers-zero-libc/batch18:verify_outreach_copy_audit" \
  "om_batch19:integration/office-managers-zero-libc/batch19:verify_shadow_policy" \
  "om_batch20:integration/office-managers-zero-libc/batch20:verify_tender_demand_qualification" \
  "native_app_zero_libc:integration/native-app/zero-libc:native_app_keyed_order" \
  "native_subsys_batch2:integration/native-subsystems-zero-libc/batch2:native_reuse_context_conv_gate" \
  "native_subsys_batch3:integration/native-subsystems-zero-libc/batch3:native_compiler_examples_gate" \
  "native_subsys_batch4:integration/native-subsystems-zero-libc/batch4:native_examples_contracts_gate" \
  "native_subsys_batch5:integration/native-subsystems-zero-libc/batch5:native_compose_components_gate" \
  "native_subsys_batch6:integration/native-subsystems-zero-libc/batch6:native_greenchat_analytics_gate" \
  "native_subsys_batch7:integration/native-subsystems-zero-libc/batch7:native_accum_order_affine_gate" \
  "native_subsys_batch8:integration/native-subsystems-zero-libc/batch8:native_physical_posting_gate" \
  "native_subsys_batch9:integration/native-subsystems-zero-libc/batch9:native_physical_deadline_gate" \
  "native_subsys_batch10:integration/native-subsystems-zero-libc/batch10:native_cmd_vecfold_repair_gate" \
  "native_subsys_batch11:integration/native-subsystems-zero-libc/batch11:native_recurrence_machine_gate" \
  "native_subsys_batch12:integration/native-subsystems-zero-libc/batch12:native_state_nonlin_event_gate" \
  "native_subsys_batch13:integration/native-subsystems-zero-libc/batch13:native_accum_cycle_wallet_gate" \
  "native_subsys_batch14:integration/native-subsystems-zero-libc/batch14:native_ledger_suite_gate" \
  "native_subsys_batch15:integration/native-subsystems-zero-libc/batch15:native_ledger_synth_keyed_gate" \
  "native_subsys_batch16:integration/native-subsystems-zero-libc/batch16:native_geom_apps_gate" \
  "native_subsys_batch17:integration/native-subsystems-zero-libc/batch17:native_curve_mat_logistics_gate" \
  "native_subsys_batch18:integration/native-subsystems-zero-libc/batch18:native_gc_apps_gate" \
  "native_subsys_batch19:integration/native-subsystems-zero-libc/batch19:native_gc_compose_chat_gate" \
  "native_subsys_batch20:integration/native-subsystems-zero-libc/batch20:native_proto_routes_gate" \
  "native_subsys_batch21:integration/native-subsystems-zero-libc/batch21:native_pg_scram_comp_gate" \
  "native_subsys_batch22:integration/native-subsystems-zero-libc/batch22:native_tensor_graphs_gate" \
  "greenchat_mjs_batch01:integration/greenchat-mjs-zero-libc/batch01:gs_greenchat_mjs_purchase_router" \
  "greenchat_mjs_batch02:integration/greenchat-mjs-zero-libc/batch02:gs_greenchat_mjs_capital_risk_gates" \
  "greenchat_mjs_batch03:integration/greenchat-mjs-zero-libc/batch03:gs_greenchat_mjs_dex_spot_costs" \
  "greenchat_mjs_batch04:integration/greenchat-mjs-zero-libc/batch04:gs_greenchat_mjs_dex_spot_economics" \
  "greenchat_mjs_batch05:integration/greenchat-mjs-zero-libc/batch05:gs_greenchat_mjs_dispute_rules" \
  "greenchat_mjs_batch06:integration/greenchat-mjs-zero-libc/batch06:gs_greenchat_mjs_yield_benchmark_shadow" \
  "greenchat_mjs_batch07:integration/greenchat-mjs-zero-libc/batch07:gs_greenchat_mjs_external_market_exposure_policy" \
  "greenchat_mjs_batch08:integration/greenchat-mjs-zero-libc/batch08:gs_greenchat_mjs_yield_margin_retention" \
  "greenchat_mjs_batch09:integration/greenchat-mjs-zero-libc/batch09:gs_greenchat_mjs_capital_liquidity_stress" \
  "greenchat_mjs_batch10:integration/greenchat-mjs-zero-libc/batch10:gs_greenchat_mjs_finance_technical_preflight" \
  "greenchat_mjs_batch11:integration/greenchat-mjs-zero-libc/batch11:gs_greenchat_mjs_yield_policy" \
  "greenchat_mjs_batch12:integration/greenchat-mjs-zero-libc/batch12:gs_greenchat_mjs_yield_reward_shadow" \
  "greenchat_mjs_batch13:integration/greenchat-mjs-zero-libc/batch13:gs_greenchat_mjs_evm_fee_components" \
  "greenchat_mjs_batch14:integration/greenchat-mjs-zero-libc/batch14:gs_greenchat_mjs_privacy_policy" \
  "greenchat_mjs_batch15:integration/greenchat-mjs-zero-libc/batch15:gs_greenchat_mjs_gusd_risk" \
  "greenchat_mjs_batch16:integration/greenchat-mjs-zero-libc/batch16:gs_greenchat_mjs_economic_policy" \
  "greenchat_mjs_batch17:integration/greenchat-mjs-zero-libc/batch17:gs_greenchat_mjs_yield_eligibility" \
  "greenchat_mjs_batch18:integration/greenchat-mjs-zero-libc/batch18:gs_greenchat_mjs_chain_destination" \
  "greenchat_mjs_batch19:integration/greenchat-mjs-zero-libc/batch19:gs_greenchat_mjs_conference_auth" \
  "greenchat_mjs_batch20:integration/greenchat-mjs-zero-libc/batch20:gs_greenchat_mjs_util_text" \
  "greenchat_mjs_batch21:integration/greenchat-mjs-zero-libc/batch21:gs_greenchat_mjs_pow" \
  "greenchat_mjs_batch22:integration/greenchat-mjs-zero-libc/batch22:gs_greenchat_mjs_bot_scopes" \
  "greenchat_mjs_batch23:integration/greenchat-mjs-zero-libc/batch23:gs_greenchat_mjs_social_content" \
  "greenchat_mjs_batch24:integration/greenchat-mjs-zero-libc/batch24:gs_greenchat_mjs_offgrid_keys" \
  "greenchat_mjs_batch25:integration/greenchat-mjs-zero-libc/batch25:gs_greenchat_mjs_reaction_policy" \
  "greenchat_mjs_batch26:integration/greenchat-mjs-zero-libc/batch26:gs_greenchat_mjs_message_contract" \
  "greenchat_mjs_batch27:integration/greenchat-mjs-zero-libc/batch27:gs_greenchat_mjs_wallet_settlement" \
  "greenchat_mjs_batch28:integration/greenchat-mjs-zero-libc/batch28:gs_greenchat_mjs_geo_region" \
  "greenchat_mjs_batch29:integration/greenchat-mjs-zero-libc/batch29:gs_greenchat_mjs_imagesize" \
  "greenchat_mjs_batch30:integration/greenchat-mjs-zero-libc/batch30:gs_greenchat_mjs_exact_amount" \
  "greenchat_mjs_batch31:integration/greenchat-mjs-zero-libc/batch31:gs_greenchat_mjs_fee_policy" \
  "greenchat_mjs_batch32:integration/greenchat-mjs-zero-libc/batch32:gs_greenchat_mjs_p2p_merchant_schedule" \
  "greenchat_mjs_batch33:integration/greenchat-mjs-zero-libc/batch33:gs_greenchat_mjs_green_assets" \
  "greenchat_mjs_batch34:integration/greenchat-mjs-zero-libc/batch34:gs_greenchat_mjs_asset_network" \
  "greenchat_mjs_batch35:integration/greenchat-mjs-zero-libc/batch35:gs_greenchat_mjs_client_op_id" \
  "greenchat_mjs_batch36:integration/greenchat-mjs-zero-libc/batch36:gs_greenchat_mjs_call_id" \
  "greenchat_mjs_batch37:integration/greenchat-mjs-zero-libc/batch37:gs_greenchat_mjs_dispute_http_errors" \
  "greenchat_mjs_batch38:integration/greenchat-mjs-zero-libc/batch38:gs_greenchat_mjs_ledger_bounds" \
  "greenchat_mjs_batch39:integration/greenchat-mjs-zero-libc/batch39:gs_greenchat_mjs_telegram_compat" \
  "greenchat_mjs_batch40:integration/greenchat-mjs-zero-libc/batch40:gs_greenchat_mjs_qr_login_link" \
  "greenchat_mjs_batch41:integration/greenchat-mjs-zero-libc/batch41:gs_greenchat_mjs_notify_render" \
  "greenchat_mjs_batch42:integration/greenchat-mjs-zero-libc/batch42:gs_greenchat_mjs_sticker_cutout" \
  "greenchat_mjs_batch43:integration/greenchat-mjs-zero-libc/batch43:gs_greenchat_mjs_message_request_contract" \
  "greenchat_mjs_batch44:integration/greenchat-mjs-zero-libc/batch44:gs_greenchat_mjs_utxo" \
  "greenchat_mjs_batch45:integration/greenchat-mjs-zero-libc/batch45:gs_greenchat_mjs_external_market_quote_policy" \
  "greenchat_mjs_batch46:integration/greenchat-mjs-zero-libc/batch46:gs_greenchat_mjs_account_suspension" \
  "greenchat_mjs_batch47:integration/greenchat-mjs-zero-libc/batch47:gs_greenchat_mjs_device_label" \
  "greenchat_mjs_batch48:integration/greenchat-mjs-zero-libc/batch48:gs_greenchat_mjs_netguard" \
  "greenchat_mjs_batch49:integration/greenchat-mjs-zero-libc/batch49:gs_greenchat_mjs_diag_redact" \
  "greenchat_mjs_batch50:integration/greenchat-mjs-zero-libc/batch50:gs_greenchat_mjs_solvency_merkle_sum" \
  "greenchat_mjs_batch51:integration/greenchat-mjs-zero-libc/batch51:gs_greenchat_mjs_crypto_stream" \
  "greenchat_mjs_batch52:integration/greenchat-mjs-zero-libc/batch52:gs_greenchat_mjs_http_service" \
  "greenchat_mjs_batch53:integration/greenchat-mjs-zero-libc/batch53:gs_greenchat_mjs_totp" \
  "greenchat_mjs_batch54:integration/greenchat-mjs-zero-libc/batch54:gs_greenchat_mjs_guard_hub" \
  "greenchat_mjs_batch55:integration/greenchat-mjs-zero-libc/batch55:gs_greenchat_mjs_unread" \
  "greenchat_zl_batch10:integration/greenchat-zero-libc/batch10:gs_greenchat_solvency_merkle_sum" \
  "greenchat_zl_batch11:integration/greenchat-zero-libc/batch11:gs_greenchat_totp" \
  "greenchat_zl_batch12:integration/greenchat-zero-libc/batch12:gs_greenchat_crypto_stream" \
  "greenchat_zl_batch13:integration/greenchat-zero-libc/batch13:gs_greenchat_guard_hub_laws" \
  "greenchat_zl_batch14:integration/greenchat-zero-libc/batch14:gs_greenchat_http_service" \
  "greenchat_zl_batch15:integration/greenchat-zero-libc/batch15:gs_greenchat_resident_rpc" \
  "greenchat_zl_batch16:integration/greenchat-zero-libc/batch16:gs_greenchat_geo_region" \
  "greenchat_zl_batch17:integration/greenchat-zero-libc/batch17:gs_greenchat_exact_amount" \
  "greenchat_zl_batch18:integration/greenchat-zero-libc/batch18:gs_greenchat_diag_redact" \
  "greenchat_zl_batch19:integration/greenchat-zero-libc/batch19:gs_greenchat_bot_scopes" \
  "greenchat_zl_batch2:integration/greenchat-zero-libc/batch2:gs_greenchat_purchase_router" \
  "greenchat_zl_batch20:integration/greenchat-zero-libc/batch20:gs_greenchat_netguard" \
  "greenchat_zl_batch21:integration/greenchat-zero-libc/batch21:gs_greenchat_message_contract" \
  "greenchat_zl_batch22:integration/greenchat-zero-libc/batch22:gs_greenchat_reaction_policy" \
  "greenchat_zl_batch23:integration/greenchat-zero-libc/batch23:gs_greenchat_p2p_merchant_schedule" \
  "greenchat_zl_batch24:integration/greenchat-zero-libc/batch24:gs_greenchat_wallet_settlement" \
  "greenchat_zl_batch25:integration/greenchat-zero-libc/batch25:gs_greenchat_qr_login_link" \
  "greenchat_zl_batch26:integration/greenchat-zero-libc/batch26:gs_greenchat_device_label" \
  "greenchat_zl_batch27:integration/greenchat-zero-libc/batch27:gs_greenchat_fee_policy" \
  "greenchat_zl_batch28:integration/greenchat-zero-libc/batch28:gs_greenchat_pow" \
  "greenchat_zl_batch29:integration/greenchat-zero-libc/batch29:gs_greenchat_yield_margin_retention" \
  "greenchat_zl_batch3:integration/greenchat-zero-libc/batch3:gs_greenchat_gusd_risk" \
  "greenchat_zl_batch30:integration/greenchat-zero-libc/batch30:gs_greenchat_yield_policy" \
  "greenchat_zl_batch31:integration/greenchat-zero-libc/batch31:gs_greenchat_social_content" \
  "greenchat_zl_batch32:integration/greenchat-zero-libc/batch32:gs_greenchat_chain_destination" \
  "greenchat_zl_batch33:integration/greenchat-zero-libc/batch33:gs_greenchat_reaction_policy_json" \
  "greenchat_zl_batch34:integration/greenchat-zero-libc/batch34:gs_greenchat_conference_auth" \
  "greenchat_zl_batch35:integration/greenchat-zero-libc/batch35:gs_greenchat_imagesize" \
  "greenchat_zl_batch36:integration/greenchat-zero-libc/batch36:gs_greenchat_offgrid_keys" \
  "greenchat_zl_batch37:integration/greenchat-zero-libc/batch37:gs_greenchat_util_text" \
  "greenchat_zl_batch38:integration/greenchat-zero-libc/batch38:gs_greenchat_evm_fee_components" \
  "greenchat_zl_batch39:integration/greenchat-zero-libc/batch39:gs_greenchat_economic_policy" \
  "greenchat_zl_batch4:integration/greenchat-zero-libc/batch4:gs_greenchat_capital_risk_gates" \
  "greenchat_zl_batch40:integration/greenchat-zero-libc/batch40:gs_greenchat_yield_benchmark_shadow" \
  "greenchat_zl_batch41:integration/greenchat-zero-libc/batch41:gs_greenchat_finance_technical_preflight" \
  "greenchat_zl_batch42:integration/greenchat-zero-libc/batch42:gs_greenchat_external_market_quote_policy" \
  "greenchat_zl_batch43:integration/greenchat-zero-libc/batch43:gs_greenchat_notify_render" \
  "greenchat_zl_batch44:integration/greenchat-zero-libc/batch44:gs_greenchat_utxo" \
  "greenchat_zl_batch45:integration/greenchat-zero-libc/batch45:gs_greenchat_message_request_contract" \
  "greenchat_zl_batch46:integration/greenchat-zero-libc/batch46:gs_greenchat_yield_reward_shadow" \
  "greenchat_zl_batch47:integration/greenchat-zero-libc/batch47:gs_greenchat_dispute_http_errors" \
  "greenchat_zl_batch48:integration/greenchat-zero-libc/batch48:gs_greenchat_privacy_policy" \
  "greenchat_zl_batch49:integration/greenchat-zero-libc/batch49:gs_greenchat_yield_eligibility" \
  "greenchat_zl_batch5:integration/greenchat-zero-libc/batch5:gs_greenchat_capital_liquidity_stress" \
  "greenchat_zl_batch50:integration/greenchat-zero-libc/batch50:gs_greenchat_sticker_cutout" \
  "greenchat_zl_batch51:integration/greenchat-zero-libc/batch51:gs_greenchat_account_suspension" \
  "greenchat_zl_batch52:integration/greenchat-zero-libc/batch52:gs_greenchat_asset_network" \
  "greenchat_zl_batch53:integration/greenchat-zero-libc/batch53:gs_greenchat_call_id" \
  "greenchat_zl_batch54:integration/greenchat-zero-libc/batch54:gs_greenchat_telegram_compat" \
  "greenchat_zl_batch55:integration/greenchat-zero-libc/batch55:gs_greenchat_client_op_id" \
  "greenchat_zl_batch56:integration/greenchat-zero-libc/batch56:gs_greenchat_green_assets" \
  "greenchat_zl_batch57:integration/greenchat-zero-libc/batch57:gs_greenchat_ledger_bounds" \
  "greenchat_zl_batch6:integration/greenchat-zero-libc/batch6:gs_greenchat_dispute_rules" \
  "greenchat_zl_batch7:integration/greenchat-zero-libc/batch7:gs_greenchat_external_market_exposure_policy" \
  "greenchat_zl_batch8:integration/greenchat-zero-libc/batch8:gs_greenchat_dex_spot_economics" \
  "greenchat_zl_batch9:integration/greenchat-zero-libc/batch9:gs_greenchat_dex_spot_costs" \
  "http_zl_batch10:integration/http-zero-libc/batch10:gs_gc_batch10_validators" \
  "http_zl_batch11:integration/http-zero-libc/batch11:gs_gc_batch11_validators" \
  "http_zl_batch12:integration/http-zero-libc/batch12:gs_gc_batch12_validators" \
  "http_zl_batch13:integration/http-zero-libc/batch13:gs_gc_batch13_validators" \
  "http_zl_batch14:integration/http-zero-libc/batch14:gs_gc_batch14_validators" \
  "http_zl_batch15:integration/http-zero-libc/batch15:gs_gc_batch15_validators" \
  "http_zl_batch16:integration/http-zero-libc/batch16:gs_gc_batch16_validators" \
  "http_zl_batch4:integration/http-zero-libc/batch4:gs_gc_batch4_validators" \
  "http_zl_batch5:integration/http-zero-libc/batch5:gs_gc_batch5_validators" \
  "http_zl_batch6:integration/http-zero-libc/batch6:gs_gc_batch6_validators" \
  "http_zl_batch7:integration/http-zero-libc/batch7:gs_gc_batch7_validators" \
  "http_zl_batch8:integration/http-zero-libc/batch8:gs_gc_batch8_validators" \
  "http_zl_batch9:integration/http-zero-libc/batch9:gs_gc_batch9_validators" \
  "myvpn_gate:integration/myvpn/gate:myvpn_integration_suite_gate" \
  "native_extra_batch10:integration/native-extra-zero-libc/batch10:native_sequence_write_laws_gate" \
  "native_extra_batch11:integration/native-extra-zero-libc/batch11:native_object_ownership_gate" \
  "native_extra_batch12:integration/native-extra-zero-libc/batch12:native_constructive_affine_gate" \
  "native_extra_batch13:integration/native-extra-zero-libc/batch13:native_formula_cases_gate" \
  "native_extra_batch14:integration/native-extra-zero-libc/batch14:native_paired_median_gate" \
  "native_extra_batch15:integration/native-extra-zero-libc/batch15:native_formula_wire_gate" \
  "native_extra_batch16:integration/native-extra-zero-libc/batch16:native_choice_route_gate" \
  "native_extra_batch17:integration/native-extra-zero-libc/batch17:native_linear_cases_gate" \
  "native_extra_batch18:integration/native-extra-zero-libc/batch18:native_order3_gate" \
  "native_extra_batch19:integration/native-extra-zero-libc/batch19:native_classify3_gate" \
  "native_extra_batch2:integration/native-extra-zero-libc/batch2:native_context_membership_gate" \
  "native_extra_batch20:integration/native-extra-zero-libc/batch20:native_split_distinct_gate" \
  "native_extra_batch21:integration/native-extra-zero-libc/batch21:native_fee_tier_gate" \
  "native_extra_batch22:integration/native-extra-zero-libc/batch22:native_settle_fee_gate" \
  "native_extra_batch23:integration/native-extra-zero-libc/batch23:native_settle_exact_gate" \
  "native_extra_batch24:integration/native-extra-zero-libc/batch24:native_tier_disjunction_gate" \
  "native_extra_batch25:integration/native-extra-zero-libc/batch25:native_fee_partition_gate" \
  "native_extra_batch26:integration/native-extra-zero-libc/batch26:native_affine_div_gate" \
  "native_extra_batch27:integration/native-extra-zero-libc/batch27:native_dioph2_gate" \
  "native_extra_batch28:integration/native-extra-zero-libc/batch28:native_band3_gate" \
  "native_extra_batch29:integration/native-extra-zero-libc/batch29:native_pack2_gate" \
  "native_extra_batch3:integration/native-extra-zero-libc/batch3:native_collection_lemma_gate" \
  "native_extra_batch30:integration/native-extra-zero-libc/batch30:native_range2_gate" \
  "native_extra_batch31:integration/native-extra-zero-libc/batch31:native_band2_gate" \
  "native_extra_batch32:integration/native-extra-zero-libc/batch32:native_split_cap_gate" \
  "native_extra_batch33:integration/native-extra-zero-libc/batch33:native_balance_dioph_gate" \
  "native_extra_batch4:integration/native-extra-zero-libc/batch4:native_formula_laws_gate" \
  "native_extra_batch5:integration/native-extra-zero-libc/batch5:native_linear_boundary_gate" \
  "native_extra_batch6:integration/native-extra-zero-libc/batch6:native_ascii_lower_gate" \
  "native_extra_batch7:integration/native-extra-zero-libc/batch7:native_gc_formula_contracts_gate" \
  "native_extra_batch8:integration/native-extra-zero-libc/batch8:native_source_context_example_gate" \
  "native_extra_batch9:integration/native-extra-zero-libc/batch9:native_diophantine_bezout_gate" \
  "native_http1_zl:integration/native-http1/zero-libc:gs_http1_contract_gate" \
  "native_json_zl:integration/native-json/zero-libc:gs_json_runtime_codec" \
  "om_gate:integration/office-managers/gate:om_integration_suite_gate"; do
  _id="${_spec%%:*}"
  _rest="${_spec#*:}"
  _rel="${_rest%%:*}"
  _b="${_rest#*:}"
  _wd="$WORK/neg_w3_${_id}"
  _td="$_wd/$_rel"
  _bin="$DIR/gs_verify_${_id}.elf"
  mkdir -p "$_td"
  cp -rf "$REPO_ROOT/$_rel/"* "$_td/"
  # 1. non-exec elf
  chmod 0644 "$_td/${_b}.elf"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_noexec.out"; then
    echo "ERR: gs_verify_${_id} expected exit 1 on non-exec elf" >&2; exit 1
  fi
  chmod 0755 "$_td/${_b}.elf"
  # 2. tampered source
  printf '/* tamper */\n' >> "$_td/${_b}.c"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_tamper.out"; then
    echo "ERR: gs_verify_${_id} expected exit 1 on tampered .c" >&2; exit 1
  fi
  # 3. dynamic ELF (/bin/sh)
  cp -f /bin/sh "$_td/${_b}.elf"
  chmod 0755 "$_td/${_b}.elf"
  SH_SH=$(sha256sum "$_td/${_b}.elf" | cut -d' ' -f1)
  printf '%s  %s.elf\n' "$SH_SH" "$_b" > "$_td/SHA256SUMS"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_dyn.out"; then
    echo "ERR: gs_verify_${_id} expected exit 1 on dynamic ELF" >&2; exit 1
  fi
  # 4. path traversal + symlink O_NOFOLLOW
  printf '%s  ../escape.elf\n' "$SH_SH" > "$_td/SHA256SUMS"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_trav.out"; then
    echo "ERR: gs_verify_${_id} expected exit 1 on path traversal" >&2; exit 1
  fi
  cp -f "$REPO_ROOT/$_rel/${_b}.elf" "$_wd/real_${_b}.elf"
  rm -f "$_td/${_b}.elf"
  ln -s "$_wd/real_${_b}.elf" "$_td/${_b}.elf"
  SH_REAL=$(sha256sum "$_wd/real_${_b}.elf" | cut -d' ' -f1)
  printf '%s  %s.elf\n' "$SH_REAL" "$_b" > "$_td/SHA256SUMS"
  if env -i PATH="" "$_bin" --root "$_wd" > "${_wd}_sym.out"; then
    echo "ERR: gs_verify_${_id} expected exit 1 on symlink (O_NOFOLLOW)" >&2; exit 1
  fi
  echo "NEG_W3_${_id}_FAIL_CLOSED=4/4_PASS"
done

(cd "$DIR" && sha256sum gs_audit_zero_deps.c gs_verify_zero_deps.c gs_verify_release_gate.gs gs_verify_selfhost_smoke.c gs_verify_unicode_nfc.gs gs_pure_compile.c gs_audit_all_bins.c gs_verify_all_sha256sums.c gs_verify_git_hygiene.c gs_verify_examples_manifests.c gs_verify_pkg_agent_sync.c gs_verify_fixed_point_dirs.c gs_verify_selfhost_src_parity.c gs_verify_apps_manifest.c gs_verify_runtime_integrity.c gs_verify_hooks_and_scripts.gs gs_verify_control_plane_bins.gs gs_verify_gen_stack.gs gs_verify_provenance.c gs_verify_bundles_110.c gs_verify_src_zero_ts_gate.c gs_verify_native_subsystems_gate.c gs_verify_office_managers_gate.c gs_verify_http_suite_gate.c gs_verify_vscode_suite_gate.c gs_verify_master_suites_gate.c gs_verify_subsystems_gate.c gs_verify_src_adapters_gate.c gs_verify_greenchat_suite_gate.c gs_verify_native_extra_gate.c gs_verify_apps_zero_libc.c gs_verify_native_checkers.c gs_verify_core_tests_gate.c gs_verify_myvpn_integration.c gs_verify_vscode_zero_libc.c gs_verify_src_adapters_root.c gs_verify_slteshka.c gs_verify_http_wire.c gs_verify_native_json.c gs_verify_http_wallet.c gs_verify_om_policy.c gs_verify_greenchat_standalone.c gs_verify_greenchat_mjs_gate.c gs_verify_native_json_stream.c gs_verify_src_adapters_phase2.c gs_verify_src_adapters_phase3.c gs_verify_src_adapters_phase4.c gs_verify_src_adapters_phase5.c gs_verify_http_gc_batch2.c gs_verify_http_gc_batch3.c gs_verify_agentic_arena.c gs_verify_native_bench.c gs_verify_gso_cache.c gs_verify_all_trees_master.c gs_verify_nak_v2_gate.c gs_verify_om_batch3.c gs_verify_om_batch4.c gs_verify_om_batch5.c gs_verify_om_batch6.c gs_verify_om_batch7.c gs_verify_om_batch8.c gs_verify_om_batch9.c gs_verify_om_batch10.c gs_verify_om_batch11.c gs_verify_om_batch12.c gs_verify_om_batch13.c gs_verify_om_batch14.c gs_verify_om_batch15.c gs_verify_om_batch16.c gs_verify_om_batch17.c gs_verify_om_batch2.c gs_verify_om_batch18.c gs_verify_om_batch19.c gs_verify_om_batch20.c gs_verify_native_app_zero_libc.c gs_verify_native_subsys_batch2.c gs_verify_native_subsys_batch3.c gs_verify_native_subsys_batch4.c gs_verify_native_subsys_batch5.c gs_verify_native_subsys_batch6.c gs_verify_native_subsys_batch7.c gs_verify_native_subsys_batch8.c gs_verify_native_subsys_batch9.c gs_verify_native_subsys_batch10.c gs_verify_native_subsys_batch11.c gs_verify_native_subsys_batch12.c gs_verify_native_subsys_batch13.c gs_verify_native_subsys_batch14.c gs_verify_native_subsys_batch15.c gs_verify_native_subsys_batch16.c gs_verify_native_subsys_batch17.c gs_verify_native_subsys_batch18.c gs_verify_native_subsys_batch19.c gs_verify_native_subsys_batch20.c gs_verify_native_subsys_batch21.c gs_verify_native_subsys_batch22.c gs_verify_greenchat_mjs_batch01.c gs_verify_greenchat_mjs_batch02.c gs_verify_greenchat_mjs_batch03.c gs_verify_greenchat_mjs_batch04.c gs_verify_greenchat_mjs_batch05.c gs_verify_greenchat_mjs_batch06.c gs_verify_greenchat_mjs_batch07.c gs_verify_greenchat_mjs_batch08.c gs_verify_greenchat_mjs_batch09.c gs_verify_greenchat_mjs_batch10.c gs_verify_greenchat_mjs_batch11.c gs_verify_greenchat_mjs_batch12.c gs_verify_greenchat_mjs_batch13.c gs_verify_greenchat_mjs_batch14.c gs_verify_greenchat_mjs_batch15.c gs_verify_greenchat_mjs_batch16.c gs_verify_greenchat_mjs_batch17.c gs_verify_greenchat_mjs_batch18.c gs_verify_greenchat_mjs_batch19.c gs_verify_greenchat_mjs_batch20.c gs_verify_greenchat_mjs_batch21.c gs_verify_greenchat_mjs_batch22.c gs_verify_greenchat_mjs_batch23.c gs_verify_greenchat_mjs_batch24.c gs_verify_greenchat_mjs_batch25.c gs_verify_greenchat_mjs_batch26.c gs_verify_greenchat_mjs_batch27.c gs_verify_greenchat_mjs_batch28.c gs_verify_greenchat_mjs_batch29.c gs_verify_greenchat_mjs_batch30.c gs_verify_greenchat_mjs_batch31.c gs_verify_greenchat_mjs_batch32.c gs_verify_greenchat_mjs_batch33.c gs_verify_greenchat_mjs_batch34.c gs_verify_greenchat_mjs_batch35.c gs_verify_greenchat_mjs_batch36.c gs_verify_greenchat_mjs_batch37.c gs_verify_greenchat_mjs_batch38.c gs_verify_greenchat_mjs_batch39.c gs_verify_greenchat_mjs_batch40.c gs_verify_greenchat_mjs_batch41.c gs_verify_greenchat_mjs_batch42.c gs_verify_greenchat_mjs_batch43.c gs_verify_greenchat_mjs_batch44.c gs_verify_greenchat_mjs_batch45.c gs_verify_greenchat_mjs_batch46.c gs_verify_greenchat_mjs_batch47.c gs_verify_greenchat_mjs_batch48.c gs_verify_greenchat_mjs_batch49.c gs_verify_greenchat_mjs_batch50.c gs_verify_greenchat_mjs_batch51.c gs_verify_greenchat_mjs_batch52.c gs_verify_greenchat_mjs_batch53.c gs_verify_greenchat_mjs_batch54.c gs_verify_greenchat_mjs_batch55.c gs_verify_greenchat_zl_batch10.c gs_verify_greenchat_zl_batch11.c gs_verify_greenchat_zl_batch12.c gs_verify_greenchat_zl_batch13.c gs_verify_greenchat_zl_batch14.c gs_verify_greenchat_zl_batch15.c gs_verify_greenchat_zl_batch16.c gs_verify_greenchat_zl_batch17.c gs_verify_greenchat_zl_batch18.c gs_verify_greenchat_zl_batch19.c gs_verify_greenchat_zl_batch2.c gs_verify_greenchat_zl_batch20.c gs_verify_greenchat_zl_batch21.c gs_verify_greenchat_zl_batch22.c gs_verify_greenchat_zl_batch23.c gs_verify_greenchat_zl_batch24.c gs_verify_greenchat_zl_batch25.c gs_verify_greenchat_zl_batch26.c gs_verify_greenchat_zl_batch27.c gs_verify_greenchat_zl_batch28.c gs_verify_greenchat_zl_batch29.c gs_verify_greenchat_zl_batch3.c gs_verify_greenchat_zl_batch30.c gs_verify_greenchat_zl_batch31.c gs_verify_greenchat_zl_batch32.c gs_verify_greenchat_zl_batch33.c gs_verify_greenchat_zl_batch34.c gs_verify_greenchat_zl_batch35.c gs_verify_greenchat_zl_batch36.c gs_verify_greenchat_zl_batch37.c gs_verify_greenchat_zl_batch38.c gs_verify_greenchat_zl_batch39.c gs_verify_greenchat_zl_batch4.c gs_verify_greenchat_zl_batch40.c gs_verify_greenchat_zl_batch41.c gs_verify_greenchat_zl_batch42.c gs_verify_greenchat_zl_batch43.c gs_verify_greenchat_zl_batch44.c gs_verify_greenchat_zl_batch45.c gs_verify_greenchat_zl_batch46.c gs_verify_greenchat_zl_batch47.c gs_verify_greenchat_zl_batch48.c gs_verify_greenchat_zl_batch49.c gs_verify_greenchat_zl_batch5.c gs_verify_greenchat_zl_batch50.c gs_verify_greenchat_zl_batch51.c gs_verify_greenchat_zl_batch52.c gs_verify_greenchat_zl_batch53.c gs_verify_greenchat_zl_batch54.c gs_verify_greenchat_zl_batch55.c gs_verify_greenchat_zl_batch56.c gs_verify_greenchat_zl_batch57.c gs_verify_greenchat_zl_batch6.c gs_verify_greenchat_zl_batch7.c gs_verify_greenchat_zl_batch8.c gs_verify_greenchat_zl_batch9.c gs_verify_http_zl_batch10.c gs_verify_http_zl_batch11.c gs_verify_http_zl_batch12.c gs_verify_http_zl_batch13.c gs_verify_http_zl_batch14.c gs_verify_http_zl_batch15.c gs_verify_http_zl_batch16.c gs_verify_http_zl_batch4.c gs_verify_http_zl_batch5.c gs_verify_http_zl_batch6.c gs_verify_http_zl_batch7.c gs_verify_http_zl_batch8.c gs_verify_http_zl_batch9.c gs_verify_myvpn_gate.c gs_verify_native_extra_batch10.c gs_verify_native_extra_batch11.c gs_verify_native_extra_batch12.c gs_verify_native_extra_batch13.c gs_verify_native_extra_batch14.c gs_verify_native_extra_batch15.c gs_verify_native_extra_batch16.c gs_verify_native_extra_batch17.c gs_verify_native_extra_batch18.c gs_verify_native_extra_batch19.c gs_verify_native_extra_batch2.c gs_verify_native_extra_batch20.c gs_verify_native_extra_batch21.c gs_verify_native_extra_batch22.c gs_verify_native_extra_batch23.c gs_verify_native_extra_batch24.c gs_verify_native_extra_batch25.c gs_verify_native_extra_batch26.c gs_verify_native_extra_batch27.c gs_verify_native_extra_batch28.c gs_verify_native_extra_batch29.c gs_verify_native_extra_batch3.c gs_verify_native_extra_batch30.c gs_verify_native_extra_batch31.c gs_verify_native_extra_batch32.c gs_verify_native_extra_batch33.c gs_verify_native_extra_batch4.c gs_verify_native_extra_batch5.c gs_verify_native_extra_batch6.c gs_verify_native_extra_batch7.c gs_verify_native_extra_batch8.c gs_verify_native_extra_batch9.c gs_verify_native_http1_zl.c gs_verify_native_json_zl.c gs_verify_om_gate.c gs_test_zero_node_runner.c build_and_test.sh MANIFEST.md gs_audit_zero_deps.elf gs_verify_zero_deps.elf gs_verify_release_gate.elf gs_verify_selfhost_smoke.elf gs_verify_unicode_nfc.elf gs_pure_compile.elf gs_audit_all_bins.elf gs_verify_all_sha256sums.elf gs_verify_git_hygiene.elf gs_verify_examples_manifests.elf gs_verify_pkg_agent_sync.elf gs_verify_fixed_point_dirs.elf gs_verify_selfhost_src_parity.elf gs_verify_apps_manifest.elf gs_verify_runtime_integrity.elf gs_verify_hooks_and_scripts.elf gs_verify_control_plane_bins.elf gs_verify_gen_stack.elf gs_verify_provenance.elf gs_verify_bundles_110.elf gs_verify_src_zero_ts_gate.elf gs_verify_native_subsystems_gate.elf gs_verify_office_managers_gate.elf gs_verify_http_suite_gate.elf gs_verify_vscode_suite_gate.elf gs_verify_master_suites_gate.elf gs_verify_subsystems_gate.elf gs_verify_src_adapters_gate.elf gs_verify_greenchat_suite_gate.elf gs_verify_native_extra_gate.elf gs_verify_apps_zero_libc.elf gs_verify_native_checkers.elf gs_verify_core_tests_gate.elf gs_verify_myvpn_integration.elf gs_verify_vscode_zero_libc.elf gs_verify_src_adapters_root.elf gs_verify_slteshka.elf gs_verify_http_wire.elf gs_verify_native_json.elf gs_verify_http_wallet.elf gs_verify_om_policy.elf gs_verify_greenchat_standalone.elf gs_verify_greenchat_mjs_gate.elf gs_verify_native_json_stream.elf gs_verify_src_adapters_phase2.elf gs_verify_src_adapters_phase3.elf gs_verify_src_adapters_phase4.elf gs_verify_src_adapters_phase5.elf gs_verify_http_gc_batch2.elf gs_verify_http_gc_batch3.elf gs_verify_agentic_arena.elf gs_verify_native_bench.elf gs_verify_gso_cache.elf gs_verify_all_trees_master.elf gs_verify_nak_v2_gate.elf gs_verify_om_batch3.elf gs_verify_om_batch4.elf gs_verify_om_batch5.elf gs_verify_om_batch6.elf gs_verify_om_batch7.elf gs_verify_om_batch8.elf gs_verify_om_batch9.elf gs_verify_om_batch10.elf gs_verify_om_batch11.elf gs_verify_om_batch12.elf gs_verify_om_batch13.elf gs_verify_om_batch14.elf gs_verify_om_batch15.elf gs_verify_om_batch16.elf gs_verify_om_batch17.elf gs_verify_om_batch2.elf gs_verify_om_batch18.elf gs_verify_om_batch19.elf gs_verify_om_batch20.elf gs_verify_native_app_zero_libc.elf gs_verify_native_subsys_batch2.elf gs_verify_native_subsys_batch3.elf gs_verify_native_subsys_batch4.elf gs_verify_native_subsys_batch5.elf gs_verify_native_subsys_batch6.elf gs_verify_native_subsys_batch7.elf gs_verify_native_subsys_batch8.elf gs_verify_native_subsys_batch9.elf gs_verify_native_subsys_batch10.elf gs_verify_native_subsys_batch11.elf gs_verify_native_subsys_batch12.elf gs_verify_native_subsys_batch13.elf gs_verify_native_subsys_batch14.elf gs_verify_native_subsys_batch15.elf gs_verify_native_subsys_batch16.elf gs_verify_native_subsys_batch17.elf gs_verify_native_subsys_batch18.elf gs_verify_native_subsys_batch19.elf gs_verify_native_subsys_batch20.elf gs_verify_native_subsys_batch21.elf gs_verify_native_subsys_batch22.elf gs_verify_greenchat_mjs_batch01.elf gs_verify_greenchat_mjs_batch02.elf gs_verify_greenchat_mjs_batch03.elf gs_verify_greenchat_mjs_batch04.elf gs_verify_greenchat_mjs_batch05.elf gs_verify_greenchat_mjs_batch06.elf gs_verify_greenchat_mjs_batch07.elf gs_verify_greenchat_mjs_batch08.elf gs_verify_greenchat_mjs_batch09.elf gs_verify_greenchat_mjs_batch10.elf gs_verify_greenchat_mjs_batch11.elf gs_verify_greenchat_mjs_batch12.elf gs_verify_greenchat_mjs_batch13.elf gs_verify_greenchat_mjs_batch14.elf gs_verify_greenchat_mjs_batch15.elf gs_verify_greenchat_mjs_batch16.elf gs_verify_greenchat_mjs_batch17.elf gs_verify_greenchat_mjs_batch18.elf gs_verify_greenchat_mjs_batch19.elf gs_verify_greenchat_mjs_batch20.elf gs_verify_greenchat_mjs_batch21.elf gs_verify_greenchat_mjs_batch22.elf gs_verify_greenchat_mjs_batch23.elf gs_verify_greenchat_mjs_batch24.elf gs_verify_greenchat_mjs_batch25.elf gs_verify_greenchat_mjs_batch26.elf gs_verify_greenchat_mjs_batch27.elf gs_verify_greenchat_mjs_batch28.elf gs_verify_greenchat_mjs_batch29.elf gs_verify_greenchat_mjs_batch30.elf gs_verify_greenchat_mjs_batch31.elf gs_verify_greenchat_mjs_batch32.elf gs_verify_greenchat_mjs_batch33.elf gs_verify_greenchat_mjs_batch34.elf gs_verify_greenchat_mjs_batch35.elf gs_verify_greenchat_mjs_batch36.elf gs_verify_greenchat_mjs_batch37.elf gs_verify_greenchat_mjs_batch38.elf gs_verify_greenchat_mjs_batch39.elf gs_verify_greenchat_mjs_batch40.elf gs_verify_greenchat_mjs_batch41.elf gs_verify_greenchat_mjs_batch42.elf gs_verify_greenchat_mjs_batch43.elf gs_verify_greenchat_mjs_batch44.elf gs_verify_greenchat_mjs_batch45.elf gs_verify_greenchat_mjs_batch46.elf gs_verify_greenchat_mjs_batch47.elf gs_verify_greenchat_mjs_batch48.elf gs_verify_greenchat_mjs_batch49.elf gs_verify_greenchat_mjs_batch50.elf gs_verify_greenchat_mjs_batch51.elf gs_verify_greenchat_mjs_batch52.elf gs_verify_greenchat_mjs_batch53.elf gs_verify_greenchat_mjs_batch54.elf gs_verify_greenchat_mjs_batch55.elf gs_verify_greenchat_zl_batch10.elf gs_verify_greenchat_zl_batch11.elf gs_verify_greenchat_zl_batch12.elf gs_verify_greenchat_zl_batch13.elf gs_verify_greenchat_zl_batch14.elf gs_verify_greenchat_zl_batch15.elf gs_verify_greenchat_zl_batch16.elf gs_verify_greenchat_zl_batch17.elf gs_verify_greenchat_zl_batch18.elf gs_verify_greenchat_zl_batch19.elf gs_verify_greenchat_zl_batch2.elf gs_verify_greenchat_zl_batch20.elf gs_verify_greenchat_zl_batch21.elf gs_verify_greenchat_zl_batch22.elf gs_verify_greenchat_zl_batch23.elf gs_verify_greenchat_zl_batch24.elf gs_verify_greenchat_zl_batch25.elf gs_verify_greenchat_zl_batch26.elf gs_verify_greenchat_zl_batch27.elf gs_verify_greenchat_zl_batch28.elf gs_verify_greenchat_zl_batch29.elf gs_verify_greenchat_zl_batch3.elf gs_verify_greenchat_zl_batch30.elf gs_verify_greenchat_zl_batch31.elf gs_verify_greenchat_zl_batch32.elf gs_verify_greenchat_zl_batch33.elf gs_verify_greenchat_zl_batch34.elf gs_verify_greenchat_zl_batch35.elf gs_verify_greenchat_zl_batch36.elf gs_verify_greenchat_zl_batch37.elf gs_verify_greenchat_zl_batch38.elf gs_verify_greenchat_zl_batch39.elf gs_verify_greenchat_zl_batch4.elf gs_verify_greenchat_zl_batch40.elf gs_verify_greenchat_zl_batch41.elf gs_verify_greenchat_zl_batch42.elf gs_verify_greenchat_zl_batch43.elf gs_verify_greenchat_zl_batch44.elf gs_verify_greenchat_zl_batch45.elf gs_verify_greenchat_zl_batch46.elf gs_verify_greenchat_zl_batch47.elf gs_verify_greenchat_zl_batch48.elf gs_verify_greenchat_zl_batch49.elf gs_verify_greenchat_zl_batch5.elf gs_verify_greenchat_zl_batch50.elf gs_verify_greenchat_zl_batch51.elf gs_verify_greenchat_zl_batch52.elf gs_verify_greenchat_zl_batch53.elf gs_verify_greenchat_zl_batch54.elf gs_verify_greenchat_zl_batch55.elf gs_verify_greenchat_zl_batch56.elf gs_verify_greenchat_zl_batch57.elf gs_verify_greenchat_zl_batch6.elf gs_verify_greenchat_zl_batch7.elf gs_verify_greenchat_zl_batch8.elf gs_verify_greenchat_zl_batch9.elf gs_verify_http_zl_batch10.elf gs_verify_http_zl_batch11.elf gs_verify_http_zl_batch12.elf gs_verify_http_zl_batch13.elf gs_verify_http_zl_batch14.elf gs_verify_http_zl_batch15.elf gs_verify_http_zl_batch16.elf gs_verify_http_zl_batch4.elf gs_verify_http_zl_batch5.elf gs_verify_http_zl_batch6.elf gs_verify_http_zl_batch7.elf gs_verify_http_zl_batch8.elf gs_verify_http_zl_batch9.elf gs_verify_myvpn_gate.elf gs_verify_native_extra_batch10.elf gs_verify_native_extra_batch11.elf gs_verify_native_extra_batch12.elf gs_verify_native_extra_batch13.elf gs_verify_native_extra_batch14.elf gs_verify_native_extra_batch15.elf gs_verify_native_extra_batch16.elf gs_verify_native_extra_batch17.elf gs_verify_native_extra_batch18.elf gs_verify_native_extra_batch19.elf gs_verify_native_extra_batch2.elf gs_verify_native_extra_batch20.elf gs_verify_native_extra_batch21.elf gs_verify_native_extra_batch22.elf gs_verify_native_extra_batch23.elf gs_verify_native_extra_batch24.elf gs_verify_native_extra_batch25.elf gs_verify_native_extra_batch26.elf gs_verify_native_extra_batch27.elf gs_verify_native_extra_batch28.elf gs_verify_native_extra_batch29.elf gs_verify_native_extra_batch3.elf gs_verify_native_extra_batch30.elf gs_verify_native_extra_batch31.elf gs_verify_native_extra_batch32.elf gs_verify_native_extra_batch33.elf gs_verify_native_extra_batch4.elf gs_verify_native_extra_batch5.elf gs_verify_native_extra_batch6.elf gs_verify_native_extra_batch7.elf gs_verify_native_extra_batch8.elf gs_verify_native_extra_batch9.elf gs_verify_native_http1_zl.elf gs_verify_native_json_zl.elf gs_verify_om_gate.elf gs_test_zero_node_runner.elf > SHA256SUMS && chmod 0644 SHA256SUMS && sha256sum -c SHA256SUMS)
env -i PATH="" "$WORK/gs_verify_all_sha256sums.elf" --dir "$DIR"
echo "GS_ZERO_LIBC_GENERATORS_BUILD_AND_TEST=PASS"
