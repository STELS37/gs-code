#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OP_BIN="$DIR/migration_proof_op_gate.elf"
FL_BIN="$DIR/flow_layout_gate.elf"

PASS=0
FAIL=0

check_ok() {
  local label="$1"; shift
  if "$@" >/tmp/p4_out.$$ 2>&1; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label (rc=$?)" >&2
    cat /tmp/p4_out.$$ >&2 || true
    FAIL=$((FAIL + 1))
  fi
  rm -f /tmp/p4_out.$$
}

check_rc() {
  local label="$1"
  local want="$2"; shift 2
  set +e
  "$@" >/dev/null 2>&1
  local got=$?
  set -e
  if [[ "$got" == "$want" ]]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label (want=$want got=$got)" >&2
    FAIL=$((FAIL + 1))
  fi
}

# 1. Clean-env selftests
check_ok "op --selftest" env -i PATH="" "$OP_BIN" --selftest
check_ok "fl --selftest" env -i PATH="" "$FL_BIN" --selftest

# 2. Exact operator & escape parity
OP_OUT="$(env -i PATH="" "$OP_BIN" --map-op '===')"
ESC_OUT="$(env -i PATH="" "$OP_BIN" --decode-escape n)"
if [[ "$OP_OUT" == "eq" && "$ESC_OUT" == "10" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: op=$OP_OUT esc=$ESC_OUT" >&2
  FAIL=$((FAIL + 1))
fi

# 3. Positive port-kind & edge checks
check_ok "fl --check-port-kind parameter" env -i PATH="" "$FL_BIN" --check-port-kind parameter
check_ok "fl --check-edge distinct" env -i PATH="" "$FL_BIN" --check-edge "flow:1" "flow:2"

# 4. Metadata emit checks
M1="$(env -i PATH="" "$OP_BIN" --emit-meta)"
M2="$(env -i PATH="" "$FL_BIN" --emit-meta)"
if [[ "$M1" == *'"typescript-data-path-reference-v2"'* && "$M2" == *'"gs-code/flow-v1"'* ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: meta M1=$M1 M2=$M2" >&2
  FAIL=$((FAIL + 1))
fi

# 5. Fail-closed negative tests
check_rc "op unknown -> 201" 201 env -i PATH="" "$OP_BIN" --map-op '=='
check_rc "op bad escape len -> 2" 2 env -i PATH="" "$OP_BIN" --decode-escape nn
check_rc "op unknown arg -> 2" 2 env -i PATH="" "$OP_BIN" --bogus
check_rc "fl invalid port kind -> 201" 201 env -i PATH="" "$FL_BIN" --check-port-kind call-result
check_rc "fl self-loop edge -> 201" 201 env -i PATH="" "$FL_BIN" --check-edge "flow:1" "flow:1"
check_rc "fl unknown arg -> 2" 2 env -i PATH="" "$FL_BIN" --bogus

# 6. SHA256SUMS + hygiene
check_ok "SHA256SUMS" bash -c "cd '$DIR' && sha256sum -c SHA256SUMS"
JS_CNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.ts' -o -name '*.py' \) | wc -l)"
BAK_CNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
if [[ "$JS_CNT" == "0" && "$BAK_CNT" == "0" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: hygiene JS_CNT=$JS_CNT BAK_CNT=$BAK_CNT" >&2
  FAIL=$((FAIL + 1))
fi

echo "SRC_ADAPTERS_STDLIB_P4_VERIFY=PASS:$PASS FAIL:$FAIL"
[[ "$FAIL" == "0" ]]
