#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TS_BIN="$DIR/ts_type_scanner_gate.elf"
CR_BIN="$DIR/cache_residency_utf16_gate.elf"

PASS=0
FAIL=0

check_ok() {
  local label="$1"; shift
  if "$@" >/tmp/p3_out.$$ 2>&1; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label (rc=$?)" >&2
    cat /tmp/p3_out.$$ >&2 || true
    FAIL=$((FAIL + 1))
  fi
  rm -f /tmp/p3_out.$$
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
check_ok "ts --selftest" env -i PATH="" "$TS_BIN" --selftest
check_ok "cr --selftest" env -i PATH="" "$CR_BIN" --selftest

# 2. Union counting & balanced check
U_OUT="$(env -i PATH="" "$TS_BIN" --count-unions 'Array<string | number> | (x: "a|b") => boolean | null')"
if [[ "$U_OUT" == "3" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: count-unions got=$U_OUT want=3" >&2
  FAIL=$((FAIL + 1))
fi

# 3. Residency formula exact check
R_OUT="$(env -i PATH="" "$CR_BIN" --residency 2 10 500 3 128)"
if [[ "$R_OUT" == "11508" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: residency got=$R_OUT want=11508" >&2
  FAIL=$((FAIL + 1))
fi

# 4. UTF-16 length parity with Python len(s.encode('utf-16-le')) // 2
TEST_STR=$'a\u00e9\u20ac\U0001f600'
ELF_U="$(env -i PATH="" "$CR_BIN" --utf16-len "$TEST_STR")"
if command -v python3 >/dev/null 2>&1; then
  PY_U="$(python3 -I -B -c 'import sys; s = sys.argv[1]; print(len(s.encode("utf-16-le")) // 2)' "$TEST_STR")"
  if [[ "$ELF_U" == "$PY_U" && "$ELF_U" == "5" ]]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: utf16 parity ELF=$ELF_U PY=$PY_U" >&2
    FAIL=$((FAIL + 1))
  fi
fi

# 5. Fail-closed negative tests
check_rc "ts mismatched -> 201" 201 env -i PATH="" "$TS_BIN" --check-balanced 'Array<string)'
check_rc "ts unclosed string -> 201" 201 env -i PATH="" "$TS_BIN" --count-unions '"open'
check_rc "ts unknown arg -> 2" 2 env -i PATH="" "$TS_BIN" --bogus
check_rc "cr bad residency arg -> 2" 2 env -i PATH="" "$CR_BIN" --residency 1 2 x 4 5
check_rc "cr unknown arg -> 2" 2 env -i PATH="" "$CR_BIN" --bogus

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

echo "SRC_ADAPTERS_STDLIB_P3_VERIFY=PASS:$PASS FAIL:$FAIL"
[[ "$FAIL" == "0" ]]
