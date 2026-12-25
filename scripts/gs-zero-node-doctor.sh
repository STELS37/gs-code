#!/bin/sh
# Pure-POSIX Zero-Node Doctor wrapper (delegates to zero-libc gs_zero_node_doctor.elf)
# Verifies 0 live `node` invocations across hot-path shell entrypoints and
# reports exact counts of remaining .mjs files (scripts/, dev-js-tests/, archive/, src/, src/generated/).
set -eu

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
DOCTOR_ELF="$ROOT/integration/zero-node-doctor-gs/gs_zero_node_doctor.elf"

if [ -x "$DOCTOR_ELF" ] && \
   [ "${GS_SKIP_UNIFIED_GATE:-0}" != "1" ] && \
   [ "${GS_SKIP_VERIFY_CORE:-0}" != "1" ] && \
   [ "${GS_SKIP_TEST_CORPUS_GATE:-0}" != "1" ]; then
  env -i PATH="" "$DOCTOR_ELF" "$ROOT"
  if [ "${GS_SKIP_TEST_MJS_CORE_GATE:-0}" != "1" ] && [ -x "$ROOT/integration/test-mjs-core-gate/gs_test_mjs_core_gate.elf" ]; then
    if MCG_OUT="$(env -i PATH="" "$ROOT/integration/test-mjs-core-gate/gs_test_mjs_core_gate.elf" verify-all "$ROOT")"; then
      printf '%s\n' "$MCG_OUT" | tail -n 1
    else
      printf '%s\n' "$MCG_OUT" | tail -n 5 >&2
      echo "GS_TEST_MJS_CORE_GATE=FAIL" >&2
      exit 1
    fi
  fi
  exit 0
fi

if [ -x "$DOCTOR_ELF" ]; then
  env -i PATH="" "$DOCTOR_ELF" --counts-only "$ROOT"
else
  ACTIVE_SCRIPTS_MJS="$(find "$ROOT/scripts" -maxdepth 1 -type f -name '*.mjs' | wc -l | tr -d ' ')"
  DEV_JS_TESTS_MJS="$(find "$ROOT/scripts/dev-js-tests" -maxdepth 1 -type f -name '*.mjs' 2>/dev/null | wc -l | tr -d ' ')"
  ARCHIVED_SCRIPTS_MJS="$(find "$ROOT/scripts/legacy-archive" -maxdepth 1 -type f -name '*.mjs' 2>/dev/null | wc -l | tr -d ' ')"
  SRC_ALL_MJS="$(find "$ROOT/src" -type f -name '*.mjs' | wc -l | tr -d ' ')"
  SRC_GEN_MJS="$(find "$ROOT/src/generated" -maxdepth 1 -type f -name '*.mjs' 2>/dev/null | wc -l | tr -d ' ')"
  SRC_LEGACY_BRIDGE_MJS="$(find "$ROOT/src/legacy-bridge" -type f -name '*.mjs' 2>/dev/null | wc -l | tr -d ' ')"

  HOT_NODE_CALLS=0
  HOT_FAILED=0

  for rel in scripts/gs scripts/gs-doctor.sh scripts/gs-arena-bench.sh scripts/verify-visual-zero-libc.sh; do
    target="$ROOT/$rel"
    [ -f "$target" ] || continue
    hits="$(grep -v '^[[:space:]]*#' "$target" | grep -Ec '(^|[;&|][[:space:]]*|\$\([[:space:]]*)node([[:space:]]+|$)' || true)"
    if [ "$hits" -gt 0 ]; then
      echo "GS_ZERO_NODE_HOT_FAIL=$rel node_calls=$hits" >&2
      HOT_NODE_CALLS=$((HOT_NODE_CALLS + hits))
      HOT_FAILED=1
    fi
  done

  if [ "$HOT_FAILED" -ne 0 ]; then
    echo "GS_ZERO_NODE_DOCTOR=FAIL (hot_node_calls=$HOT_NODE_CALLS)" >&2
    exit 1
  fi

  echo "GS_ZERO_NODE_DOCTOR=PASS (hot_node_calls=0 active_scripts_mjs=$ACTIVE_SCRIPTS_MJS dev_js_tests_mjs=$DEV_JS_TESTS_MJS archived_scripts_mjs=$ARCHIVED_SCRIPTS_MJS src_mjs=$SRC_ALL_MJS src_generated_mjs=$SRC_GEN_MJS src_legacy_bridge_mjs=$SRC_LEGACY_BRIDGE_MJS)"
fi

if [ "${GS_SKIP_UNIFIED_GATE:-0}" != "1" ] && [ -x "$ROOT/integration/unified-master-gate/gs_unified_master_gate.elf" ]; then
  if UMG_OUT="$(env -i PATH="" "$ROOT/integration/unified-master-gate/gs_unified_master_gate.elf" "$ROOT")"; then
    printf '%s\n' "$UMG_OUT" | tail -n 1
  else
    printf '%s\n' "$UMG_OUT" | tail -n 5 >&2
    echo "GS_UNIFIED_MASTER_GATE=FAIL" >&2
    exit 1
  fi
fi

if [ "${GS_SKIP_VERIFY_CORE:-0}" != "1" ] && [ -x "$ROOT/integration/verify-py-closure/gs_integration_verify_core.elf" ]; then
  if IVC_OUT="$(env -i PATH="" "$ROOT/integration/verify-py-closure/gs_integration_verify_core.elf" verify-all "$ROOT")"; then
    printf '%s\n' "$IVC_OUT" | tail -n 1
  else
    printf '%s\n' "$IVC_OUT" | tail -n 5 >&2
    echo "GS_INTEGRATION_VERIFY_ALL=FAIL" >&2
    exit 1
  fi
fi

if [ "${GS_SKIP_TEST_CORPUS_GATE:-0}" != "1" ] && [ -x "$ROOT/integration/test-corpus-gate/gs_test_corpus_gate.elf" ]; then
  if TCG_OUT="$(env -i PATH="" "$ROOT/integration/test-corpus-gate/gs_test_corpus_gate.elf" verify-all "$ROOT")"; then
    printf '%s\n' "$TCG_OUT" | tail -n 1
  else
    printf '%s\n' "$TCG_OUT" | tail -n 5 >&2
    echo "GS_TEST_CORPUS_GATE=FAIL" >&2
    exit 1
  fi
fi

if [ "${GS_SKIP_NOFOLLOW_AUDIT:-0}" != "1" ] && [ -x "$ROOT/integration/nofollow-audit/gs_nofollow_audit.elf" ]; then
  if NFA_OUT="$(env -i PATH="" "$ROOT/integration/nofollow-audit/gs_nofollow_audit.elf" "$ROOT")"; then
    printf '%s\n' "$NFA_OUT" | tail -n 1
  else
    printf '%s\n' "$NFA_OUT" | tail -n 5 >&2
    echo "GS_NOFOLLOW_AUDIT=FAIL" >&2
    exit 1
  fi
fi

if [ "${GS_SKIP_ZERO_LIBC_SEC_GATE:-0}" != "1" ] && [ -x "$ROOT/integration/security-audit-gate/gs_zero_libc_sec_gate.elf" ]; then
  if SEC_OUT="$(env -i PATH="" "$ROOT/integration/security-audit-gate/gs_zero_libc_sec_gate.elf" "$ROOT")"; then
    printf '%s\n' "$SEC_OUT" | tail -n 1
  else
    printf '%s\n' "$SEC_OUT" | tail -n 5 >&2
    echo "GS_ZERO_LIBC_SEC_GATE=FAIL" >&2
    exit 1
  fi
fi

if [ "${GS_SKIP_DOCS_PARITY_GATE:-0}" != "1" ] && [ -x "$ROOT/integration/docs-parity-gate/gs_docs_parity_gate.elf" ]; then
  if DPG_OUT="$(env -i PATH="" "$ROOT/integration/docs-parity-gate/gs_docs_parity_gate.elf" "$ROOT")"; then
    printf '%s\n' "$DPG_OUT" | tail -n 1
  else
    printf '%s\n' "$DPG_OUT" | tail -n 5 >&2
    echo "GS_DOCS_PARITY_GATE=FAIL" >&2
    exit 1
  fi
fi

if [ "${GS_SKIP_TEST_MJS_CORE_GATE:-0}" != "1" ] && [ -x "$ROOT/integration/test-mjs-core-gate/gs_test_mjs_core_gate.elf" ]; then
  if MCG_OUT="$(env -i PATH="" "$ROOT/integration/test-mjs-core-gate/gs_test_mjs_core_gate.elf" verify-all "$ROOT")"; then
    printf '%s\n' "$MCG_OUT" | tail -n 1
  else
    printf '%s\n' "$MCG_OUT" | tail -n 5 >&2
    echo "GS_TEST_MJS_CORE_GATE=FAIL" >&2
    exit 1
  fi
fi
