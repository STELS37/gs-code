#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"
DG_BIN="$DIR/diag_reuse_gate.elf"
PM_BIN="$DIR/py_migration_type_gate.elf"

PASS=0
FAIL=0

check_ok() {
  local label="$1"; shift
  if "$@" >/tmp/p5_out.$$ 2>&1; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label (rc=$?)" >&2
    cat /tmp/p5_out.$$ >&2 || true
    FAIL=$((FAIL + 1))
  fi
  rm -f /tmp/p5_out.$$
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
check_ok "dg --selftest" env -i PATH="" "$DG_BIN" --selftest
check_ok "pm --selftest" env -i PATH="" "$PM_BIN" --selftest

# 2. Diagnostics reuse simulation & IO hook positive checks
SIM="$(env -i PATH="" "$DG_BIN" --sim 10 8 0 1)"
if [[ "$SIM" == '{"mode":"dependency-empty-reuse","fallback":0,"checked":2,"reused":8,"zero_saved":10}' ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: sim mismatch: $SIM" >&2
  FAIL=$((FAIL + 1))
fi
check_ok "dg --check-io readFile" env -i PATH="" "$DG_BIN" --check-io readFile

# 3. Differential parity against Python python_migration.py TYPE dict
if command -v python3 >/dev/null 2>&1; then
  PY_PARITY="$(python3 -I -B -c "
import sys
sys.path.insert(0, '$REPO/src/adapters')
import python_migration
print(python_migration.TYPE['str'] + ',' + str(len(python_migration.BIN)) + ',' + str(len(python_migration.CMP)))
")"
  if [[ "$PY_PARITY" == "text,3,6" ]]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: python_migration parity=$PY_PARITY" >&2
    FAIL=$((FAIL + 1))
  fi
fi

# 4. Positive type normalization & op check
T_OUT="$(env -i PATH="" "$PM_BIN" --norm-type 'list[int]')"
OP_OUT="$(env -i PATH="" "$PM_BIN" --check-op '<=')"
if [[ "$T_OUT" == "ints" && "$OP_OUT" == "CMP" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: norm=$T_OUT op=$OP_OUT" >&2
  FAIL=$((FAIL + 1))
fi

# 5. Fail-closed negative tests
check_rc "dg disallowed io -> 201" 201 env -i PATH="" "$DG_BIN" --check-io writeFile
check_rc "dg unknown arg -> 2" 2 env -i PATH="" "$DG_BIN" --bogus
check_rc "pm bad type -> 201" 201 env -i PATH="" "$PM_BIN" --norm-type float
check_rc "pm bad op -> 201" 201 env -i PATH="" "$PM_BIN" --check-op '**'
check_rc "pm unknown arg -> 2" 2 env -i PATH="" "$PM_BIN" --bogus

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

echo "SRC_ADAPTERS_STDLIB_P5_VERIFY=PASS:$PASS FAIL:$FAIL"
[[ "$FAIL" == "0" ]]
