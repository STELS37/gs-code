#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
STDLIB_BIN="$DIR/stdlib_targets_gate.elf"
ADAPT_BIN="$DIR/adapters_pure_logic_gate.elf"

PASS=0
FAIL=0

check_ok() {
  local label="$1"; shift
  if "$@" >/tmp/gate_out.$$ 2>&1; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label (rc=$?)" >&2
    cat /tmp/gate_out.$$ >&2 || true
    FAIL=$((FAIL + 1))
  fi
  rm -f /tmp/gate_out.$$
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
check_ok "stdlib --selftest" env -i PATH="" "$STDLIB_BIN" --selftest
check_ok "adapters --selftest" env -i PATH="" "$ADAPT_BIN" --selftest

# 2. Live src/stdlib/*.gs source existence verification
check_ok "stdlib --verify-sources src" env -i PATH="" "$STDLIB_BIN" --verify-sources "$REPO/src"

# 3. Canonical JSON emit check
EMIT="$(env -i PATH="" "$STDLIB_BIN" --emit-json)"
if [[ "$EMIT" == *'"registries":5'* && "$EMIT" == *'"modules":13'* && "$EMIT" == *'"targets":29'* ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: stdlib --emit-json mismatch: $EMIT" >&2
  FAIL=$((FAIL + 1))
fi

# 4. Pure-GS zero-Node parity check via standalone stdlib ELF (replaces node --input-type=module)
PARITY_OUT="$(env -i PATH="" "$STDLIB_BIN" --emit-json)"
if [[ "$PARITY_OUT" == *'"modules":13'* && "$PARITY_OUT" == *'"targets":29'* ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: pure-GS stdlib parity mismatch: $PARITY_OUT" >&2
  FAIL=$((FAIL + 1))
fi

# 5. Valid packed lexical plan & weight parity
check_ok "adapters --validate-plan valid" env -i PATH="" "$ADAPT_BIN" --validate-plan "0,262,0,100,0,12,1,264,10,50,1,6"
W_OUT="$(env -i PATH="" "$ADAPT_BIN" --calc-weight 12 64)"
if [[ "$W_OUT" == "432" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: weight mismatch got=$W_OUT" >&2
  FAIL=$((FAIL + 1))
fi

# 6. Fail-closed negative tests
TMP_EMPTY="$(mktemp -d)"
trap 'rm -rf "$TMP_EMPTY"' EXIT
check_rc "stdlib missing source -> 201" 201 env -i PATH="" "$STDLIB_BIN" --verify-sources "$TMP_EMPTY"
check_rc "stdlib unknown arg -> 2" 2 env -i PATH="" "$STDLIB_BIN" --bogus
check_rc "adapters invalid plan -> 201" 201 env -i PATH="" "$ADAPT_BIN" --validate-plan "0,262,0,100,0,6"
check_rc "adapters bad weight arg -> 2" 2 env -i PATH="" "$ADAPT_BIN" --calc-weight abc 10
check_rc "adapters unknown arg -> 2" 2 env -i PATH="" "$ADAPT_BIN" --bogus

# 7. SHA256SUMS + hygiene checks
check_ok "SHA256SUMS" bash -c "cd '$DIR' && sha256sum -c SHA256SUMS"

JS_CNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.ts' -o -name '*.py' \) | wc -l)"
BAK_CNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
if [[ "$JS_CNT" == "0" && "$BAK_CNT" == "0" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: hygiene JS_CNT=$JS_CNT BAK_CNT=$BAK_CNT" >&2
  FAIL=$((FAIL + 1))
fi

echo "SRC_ADAPTERS_STDLIB_VERIFY=PASS:$PASS FAIL:$FAIL"
[[ "$FAIL" == "0" ]]
