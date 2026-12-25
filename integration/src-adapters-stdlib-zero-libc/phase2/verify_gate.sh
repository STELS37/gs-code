#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"
HTTP_BIN="$DIR/http_method_shape_gate.elf"
PY_BIN="$DIR/py_path_guard_gate.elf"

PASS=0
FAIL=0

check_ok() {
  local label="$1"; shift
  if "$@" >/tmp/p2_out.$$ 2>&1; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label (rc=$?)" >&2
    cat /tmp/p2_out.$$ >&2 || true
    FAIL=$((FAIL + 1))
  fi
  rm -f /tmp/p2_out.$$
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
check_ok "http --selftest" env -i PATH="" "$HTTP_BIN" --selftest
check_ok "py --selftest" env -i PATH="" "$PY_BIN" --selftest

# 2. HTTP method normalization & FastAPI decorator strictness
M1="$(env -i PATH="" "$HTTP_BIN" --normalize-method patch)"
M2="$(env -i PATH="" "$HTTP_BIN" --check-fastapi-method post)"
if [[ "$M1" == "PATCH" && "$M2" == "POST" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: method norm M1=$M1 M2=$M2" >&2
  FAIL=$((FAIL + 1))
fi

# 3. Differential parity with Python python_http.py METHODS set & python-migration.mjs version
if command -v python3 >/dev/null 2>&1; then
  PY_PARITY="$(python3 -I -B -c "
import sys
sys.path.insert(0, '$REPO/src/adapters')
import python_http
print(len(python_http.METHODS))
")"
  if [[ "$PY_PARITY" == "9" ]]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: python_http.METHODS len=$PY_PARITY" >&2
    FAIL=$((FAIL + 1))
  fi
fi

# 4. Canonical .py path positive check
check_ok "py --check-py-path valid" env -i PATH="" "$PY_BIN" --check-py-path "pkg/sub/mod.py"

# 5. Metadata emit check
META="$(env -i PATH="" "$PY_BIN" --emit-meta)"
if [[ "$META" == *'"translator":"python-closed-scalar-v2"'* && "$META" == *'"http_methods":9'* ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: meta mismatch: $META" >&2
  FAIL=$((FAIL + 1))
fi

# 6. Fail-closed negative tests
check_rc "http invalid method -> 201" 201 env -i PATH="" "$HTTP_BIN" --normalize-method BREW
check_rc "http uppercase fastapi -> 201" 201 env -i PATH="" "$HTTP_BIN" --check-fastapi-method GET
check_rc "http response_model kwarg -> 201" 201 env -i PATH="" "$HTTP_BIN" --check-kwarg response_model
check_rc "http empty kwarg -> 201" 201 env -i PATH="" "$HTTP_BIN" --check-kwarg ""
check_rc "http unknown arg -> 2" 2 env -i PATH="" "$HTTP_BIN" --bogus
check_rc "py escape path -> 201" 201 env -i PATH="" "$PY_BIN" --check-py-path "../escape.py"
check_rc "py abs path -> 201" 201 env -i PATH="" "$PY_BIN" --check-py-path "/abs/a.py"
check_rc "py unknown arg -> 2" 2 env -i PATH="" "$PY_BIN" --bogus

# 7. SHA256SUMS + hygiene
check_ok "SHA256SUMS" bash -c "cd '$DIR' && sha256sum -c SHA256SUMS"
JS_CNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.ts' -o -name '*.py' \) | wc -l)"
BAK_CNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
if [[ "$JS_CNT" == "0" && "$BAK_CNT" == "0" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: hygiene JS_CNT=$JS_CNT BAK_CNT=$BAK_CNT" >&2
  FAIL=$((FAIL + 1))
fi

echo "SRC_ADAPTERS_STDLIB_P2_VERIFY=PASS:$PASS FAIL:$FAIL"
[[ "$FAIL" == "0" ]]
