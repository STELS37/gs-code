#!/bin/sh
# Pure-POSIX One-Shot Unified Verification Pipeline (0 Node, 0 Python, 0 awk, 0 perl)
# Runs: bootstrap (5/5) -> test (1270/1270) -> contracts (10/10) -> bench -> apps (6/6)
#       -> verify-std-imports -> doctor -> std-index-freshness -> std-dedup -> record-views -> effect-seccomp
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
SCRIPTS_DIR="$ROOT/scripts"
GS_CLI="$SCRIPTS_DIR/gs"
cd "$ROOT"

STEPS=0
TOTAL=16

run_step() {
  _name="$1"
  shift
  STEPS=$((STEPS + 1))
  echo "=== [verify-all $STEPS/$TOTAL] $_name ==="
  _rc=0
  "$@" || _rc=$?
  if [ "$_rc" -ne 0 ]; then
    echo "GS_VERIFY_ALL=FAIL step=$_name rc=$_rc completed=$((STEPS - 1))/$TOTAL"
    exit "$_rc"
  fi
  echo "[verify-all $STEPS/$TOTAL] $_name=PASS"
}

run_step bootstrap            "$GS_CLI" bootstrap
run_step test                 "$GS_CLI" test
run_step contracts            "$GS_CLI" contracts
run_step bench                "$GS_CLI" bench
run_step apps                 "$GS_CLI" apps
run_step verify-std-imports   "$SCRIPTS_DIR/verify-std-imports.sh"
run_step doctor               "$GS_CLI" doctor
run_step std-index-freshness  "$SCRIPTS_DIR/pure-gs/gs_check_std_semantic_index.elf"
run_step std-dedup            "$SCRIPTS_DIR/test-gs-std-dedup.sh"
run_step record-views         "$GS_CLI" record-lower "$ROOT/selfhost-pure-gs/gates/record-views/schema_packet.gs" /dev/null
run_step effect-seccomp       "$ROOT/selfhost-pure-gs/gates/effect-seccomp/build_and_test.sh"
run_step agent-loop-e2e          "$ROOT/selfhost-pure-gs/gates/agent-loop-e2e/build_and_test.sh"
run_step pillar5-map-selftest    "$SCRIPTS_DIR/gs-map.sh" --selftest
run_step pillar5-impact-selftest "$SCRIPTS_DIR/gs-impact.sh" --selftest
run_step pillar5-cli-e2e         "$SCRIPTS_DIR/pure-gs/gs_test_pillar5_cli_e2e.elf"
run_step zero-md-semantic        "$GS_CLI" run "$ROOT/selfhost-pure-gs/gates/pillar5-pure-gate/pillar5_pure_gate.elf" 0 0 0 0 0 0 0 0

echo "GS_VERIFY_ALL=PASS steps=$STEPS/$TOTAL"
