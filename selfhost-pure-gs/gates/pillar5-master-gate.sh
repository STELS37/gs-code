#!/usr/bin/env bash
# selfhost-pure-gs/gates/pillar5-master-gate.sh
# Unified read-only master gate for GS Pillar 5 ("Zero-MD Semantic Layer").
# Runs all live Pillar 5 gates, records per-gate wall_ms & status, and supports --json.
# Strictly read-only on all sibling directories; zero mutations, zero temp clutter left behind.
#
# Usage:
#   ./selfhost-pure-gs/gates/pillar5-master-gate.sh
#   ./selfhost-pure-gs/gates/pillar5-master-gate.sh --json
set -euo pipefail

JSON_MODE=0
for arg in "$@"; do
  case "$arg" in
    --json) JSON_MODE=1 ;;
    -h|--help)
      echo "Usage: $0 [--json]"
      exit 0
      ;;
    *)
      echo "ERROR: unexpected argument: $arg" >&2
      exit 2
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

PASS_COUNT=0
FAIL_COUNT=0
SKIP_COUNT=0
TOTAL_T0_NS=$(date +%s%N)
RESULTS_FILE="$(mktemp "${TMPDIR:-/tmp}/pillar5-master-XXXXXX.tsv")"
trap 'rm -f "$RESULTS_FILE"' EXIT

now_ns() {
  date +%s%N
}

record_result() {
  local name="$1" status="$2" wall_ms="$3" detail="$4"
  # sanitize tabs/newlines for TSV
  detail="${detail//$'\t'/ }"
  detail="${detail//$'\n'/; }"
  printf '%s\t%s\t%s\t%s\n' "$name" "$status" "$wall_ms" "$detail" >> "$RESULTS_FILE"
  case "$status" in
    PASS) PASS_COUNT=$((PASS_COUNT + 1)) ;;
    FAIL) FAIL_COUNT=$((FAIL_COUNT + 1)) ;;
    SKIP) SKIP_COUNT=$((SKIP_COUNT + 1)) ;;
  esac
}

run_gate_expect_ok() {
  local name="$1" check_path="$2"
  shift 2
  if [[ -L "$check_path" || ! -e "$check_path" ]]; then
    record_result "$name" "SKIP" "0" "missing_or_symlink:$check_path"
    return 0
  fi
  local t0 t1 ms out rc
  t0=$(now_ns)
  set +e
  out="$("$@" 2>&1)"
  rc=$?
  set -e
  t1=$(now_ns)
  ms=$(( (t1 - t0) / 1000000 ))
  if [[ "$rc" -eq 0 ]]; then
    local last_line
    last_line="$(printf '%s\n' "$out" | tail -n 1)"
    record_result "$name" "PASS" "$ms" "$last_line"
  else
    local tail_err
    tail_err="$(printf '%s\n' "$out" | tail -n 2)"
    record_result "$name" "FAIL" "$ms" "rc=$rc $tail_err"
  fi
}

run_gate_expect_fail() {
  local name="$1" check_path="$2"
  shift 2
  if [[ -L "$check_path" || ! -e "$check_path" ]]; then
    record_result "$name" "SKIP" "0" "missing_or_symlink:$check_path"
    return 0
  fi
  local t0 t1 ms out rc
  t0=$(now_ns)
  set +e
  out="$("$@" 2>&1)"
  rc=$?
  set -e
  t1=$(now_ns)
  ms=$(( (t1 - t0) / 1000000 ))
  if [[ "$rc" -ne 0 ]]; then
    local first_line
    first_line="$(printf '%s\n' "$out" | grep -E 'VIOLATION|FAIL|error' | head -n 1 || printf '%s\n' "$out" | head -n 1)"
    record_result "$name" "PASS" "$ms" "neg_catch_rc=$rc $first_line"
  else
    record_result "$name" "FAIL" "$ms" "unexpected_pass_rc=0"
  fi
}

# 1. Zero-MD pilot & multi-domain suite
run_gate_expect_ok \
  "pillar5_zero_md_pilot" \
  "$ROOT_DIR/selfhost-pure-gs/gates/pillar5-zero-md/verify_pilot.sh" \
  "$ROOT_DIR/selfhost-pure-gs/gates/pillar5-zero-md/verify_pilot.sh"

# 2. Law checker selftest + positive/negative fixtures
LAW_CHECK="$ROOT_DIR/scripts/gs-law-check.sh"
LAW_FIX="$ROOT_DIR/selfhost-pure-gs/gates/pillar5-law-gate/fixtures"
run_gate_expect_ok "gs_law_check_selftest" "$LAW_CHECK" "$LAW_CHECK" --selftest
run_gate_expect_ok "law_fixture_pass_core" "$LAW_FIX/pass_core.law" "$LAW_CHECK" "$LAW_FIX/pass_core.law"
run_gate_expect_fail "law_fixture_fail_counterexample" "$LAW_FIX/fail_law_counterexample.law" "$LAW_CHECK" "$LAW_FIX/fail_law_counterexample.law"
run_gate_expect_fail "law_fixture_fail_topology_edge" "$LAW_FIX/fail_topology_edge.law" "$LAW_CHECK" "$LAW_FIX/fail_topology_edge.law"

# 3. Deterministic machine replay (MyVPN session traces + high-volume benchmark)
REPLAY="$ROOT_DIR/scripts/gs-replay.sh"
REPLAY_DIR="$ROOT_DIR/selfhost-pure-gs/gates/pillar5-machine-replay"
run_gate_expect_ok \
  "gs_replay_myvpn_session" \
  "$REPLAY_DIR/myvpn_session_machine.elf" \
  "$REPLAY" "$REPLAY_DIR/myvpn_session_machine.elf" "$REPLAY_DIR/myvpn_session_traces.tsv"
run_gate_expect_ok \
  "pillar5_replay_bench" \
  "$REPLAY_DIR/run_replay_bench.sh" \
  "$REPLAY_DIR/run_replay_bench.sh"

# 4. Program topology map & blast-radius impact selftests
run_gate_expect_ok "gs_map_selftest" "$ROOT_DIR/scripts/gs-map.sh" "$ROOT_DIR/scripts/gs-map.sh" --selftest
run_gate_expect_ok "gs_impact_selftest" "$ROOT_DIR/scripts/gs-impact.sh" "$ROOT_DIR/scripts/gs-impact.sh" --selftest

# 5. Machine static verifier & exhaustive conformance corpus (E_P5_MACH_* -501..-507)
run_gate_expect_ok \
  "pillar5_machine_conformance" \
  "$ROOT_DIR/selfhost-pure-gs/gates/pillar5-machine-conformance/verify_machine_conformance.sh" \
  "$ROOT_DIR/selfhost-pure-gs/gates/pillar5-machine-conformance/verify_machine_conformance.sh"

TOTAL_T1_NS=$(now_ns)
TOTAL_WALL_MS=$(( (TOTAL_T1_NS - TOTAL_T0_NS) / 1000000 ))
OVERALL="PASS"
if [[ "$FAIL_COUNT" -ne 0 ]]; then
  OVERALL="FAIL"
fi

if [[ "$JSON_MODE" -eq 1 ]]; then
  python3 - "$RESULTS_FILE" "$OVERALL" "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$TOTAL_WALL_MS" << 'PY'
import json, sys
tsv_path, overall, passed, failed, skipped, wall_ms = (
    sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6])
)
gates = []
with open(tsv_path, "r", encoding="utf-8") as fh:
    for line in fh:
        parts = line.rstrip("\n").split("\t", 3)
        if len(parts) == 4:
            gates.append({
                "gate": parts[0],
                "status": parts[1],
                "wall_ms": int(parts[2]),
                "detail": parts[3],
            })
print(json.dumps({
    "pillar": 5,
    "suite": "pillar5-master-gate",
    "status": overall,
    "passed": passed,
    "failed": failed,
    "skipped": skipped,
    "wall_ms": wall_ms,
    "gates": gates,
}, indent=2))
PY
else
  while IFS=$'\t' read -r name status wall_ms detail; do
    printf '%-32s %-4s %5sms  %s\n' "$name" "$status" "$wall_ms" "$detail"
  done < "$RESULTS_FILE"
  printf 'PILLAR5_MASTER_GATE=%s passed=%d failed=%d skipped=%d wall_ms=%d\n' \
    "$OVERALL" "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$TOTAL_WALL_MS"
fi

if [[ "$FAIL_COUNT" -ne 0 ]]; then
  exit 1
fi
exit 0
