#!/bin/sh
# Pure-POSIX unified runner for all zero-libc / zero-Node verification gates.
# Strictly /bin/sh, zero direct node invocations.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/.." && pwd)
cd "$ROOT"

now_ms() {
  ns=$(date +%s%N 2>/dev/null || true)
  case "$ns" in
    *[!0-9]*|""|*N)
      printf '%s000\n' "$(date +%s)"
      ;;
    *)
      printf '%s\n' "$((ns / 1000000))"
      ;;
  esac
}

PASSED=0
FAILED=0
TOTAL=0
SUITE_T0=$(now_ms)

mkdir -p "$ROOT/.gs-cache"
STEP_LOG="$ROOT/.gs-cache/.zn-step-$$.log"

run_step() {
  name="$1"
  shift
  TOTAL=$((TOTAL + 1))
  t0=$(now_ms)
  if "$@" >"$STEP_LOG" 2>&1; then
    t1=$(now_ms)
    dt=$((t1 - t0))
    PASSED=$((PASSED + 1))
    last=$(tail -n 1 "$STEP_LOG" | tr -d '\r')
    printf '[PASS] %-28s %6dms  %s\n' "$name" "$dt" "$last"
  else
    rc=$?
    t1=$(now_ms)
    dt=$((t1 - t0))
    FAILED=$((FAILED + 1))
    printf '[FAIL] %-28s %6dms  rc=%d\n' "$name" "$dt" "$rc" >&2
    tail -n 20 "$STEP_LOG" >&2 || true
  fi
  rm -f "$STEP_LOG"
}

trap 'rm -f "$STEP_LOG"' EXIT

echo "=== GS-ZERO-NODE-ALL (POSIX /bin/sh) ==="
run_step "zero-node-doctor"          sh scripts/gs-zero-node-doctor.sh
run_step "arena-bench"               sh scripts/gs-arena-bench.sh
run_step "visual-zero-libc"          sh scripts/verify-visual-zero-libc.sh
run_step "symbol-store-zero-libc"    sh integration/native-symbol-store-zero-libc/verify.sh
run_step "gs-symbol-store"           sh scripts/test-gs-symbol-store.sh
run_step "gs-incremental-cache"      sh scripts/test-gs-incremental-cache.sh
run_step "cap-io-runtime"            sh scripts/test-cap-io-runtime.sh
run_step "cap-io-e2e"                sh scripts/test-cap-io-e2e.sh
run_step "cap-bpf-standalone"        sh scripts/test-cap-bpf-standalone.sh
run_step "cap-bpf-apps"              sh scripts/test-cap-bpf-apps.sh
run_step "generate-docs-check"       sh scripts/generate-docs.sh --check
run_step "bench-mcp-zero-libc"       sh scripts/bench-mcp-zero-libc.sh
run_step "frame-abi-myvpn"           sh examples/zero-copy-frame-abi/test_myvpn_parity.sh
run_step "frame-abi-greenchat"       sh examples/zero-copy-frame-abi/test_greenchat_parity.sh
run_step "frame-abi-ledger"          sh examples/zero-copy-frame-abi/test_ledger_parity.sh
run_step "frame-abi-slteshka"        sh examples/zero-copy-frame-abi/test_slteshka_parity.sh
run_step "frame-abi-tender"          sh examples/zero-copy-frame-abi/test_tender_parity.sh
run_step "frame-abi-office-managers" sh examples/zero-copy-frame-abi/test_office_managers_parity.sh
run_step "frame-abi-bpf-combo"       sh examples/zero-copy-frame-abi/test_frame_abi_bpf_combo.sh
run_step "verify-std-imports"        sh scripts/verify-std-imports.sh
run_step "gate-frame-abi"            sh selfhost-pure-gs/gates/frame-abi/build_and_test.sh
run_step "gate-frame-abi-apps"       sh selfhost-pure-gs/gates/frame-abi-apps/build_and_test.sh
run_step "gate-frame-envelope"       sh selfhost-pure-gs/gates/frame-envelope/build_and_test.sh
run_step "gate-frame-envelope-bpf"   sh selfhost-pure-gs/gates/frame-envelope/test_bpf_sandbox.sh

SUITE_T1=$(now_ms)
SUITE_DT=$((SUITE_T1 - SUITE_T0))

if [ "$FAILED" -eq 0 ]; then
  echo "GS_ZERO_NODE_ALL=PASS (steps=$TOTAL passed=$PASSED failed=0 total_ms=$SUITE_DT zero_node=1)"
else
  echo "GS_ZERO_NODE_ALL=FAIL (steps=$TOTAL passed=$PASSED failed=$FAILED total_ms=$SUITE_DT)" >&2
  exit 1
fi
