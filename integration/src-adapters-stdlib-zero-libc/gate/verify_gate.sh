#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE="$(cd "$DIR/.." && pwd)"
BIN="$DIR/src_adapters_suite_gate.elf"

PASS=0
FAIL=0

check_ok() {
  local label="$1"; shift
  if "$@" >/tmp/gate_suite.$$ 2>&1; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label (rc=$?)" >&2
    cat /tmp/gate_suite.$$ >&2 || true
    FAIL=$((FAIL + 1))
  fi
  rm -f /tmp/gate_suite.$$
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

# 1. Embedded SHA-256 NIST selftest + full 10/10 gate verification
check_ok "gate --selftest" env -i PATH="" "$BIN" --selftest
OUT="$(env -i PATH="" "$BIN" --verify-all "$BASE")"
echo "$OUT"
if [[ "$OUT" == "SRC_ADAPTERS_SUITE_GATE=PASS:10/10 FAIL:0" ]]; then
  PASS=$((PASS + 1))
else
  FAIL=$((FAIL + 1))
fi

# 2. Fail-closed negative tests
TMP_NEG="$(mktemp -d)"
trap 'rm -rf "$TMP_NEG"' EXIT

# Missing dir -> 201
check_rc "missing dir -> 201" 201 env -i PATH="" "$BIN" --verify-all "$TMP_NEG"

# Symlink rejection (O_NOFOLLOW) -> 201
ln -s "$BASE/stdlib_targets_gate.elf" "$TMP_NEG/stdlib_targets_gate.elf"
check_rc "symlink -> 201" 201 env -i PATH="" "$BIN" --verify-all "$TMP_NEG"

# Size mismatch -> 202
rm -f "$TMP_NEG/stdlib_targets_gate.elf"
printf 'tiny' > "$TMP_NEG/stdlib_targets_gate.elf"
chmod 0755 "$TMP_NEG/stdlib_targets_gate.elf"
check_rc "size mismatch -> 202" 202 env -i PATH="" "$BIN" --verify-all "$TMP_NEG"

# Unknown arg -> 2
check_rc "unknown arg -> 2" 2 env -i PATH="" "$BIN" --bogus

# 3. SHA256SUMS + hygiene
check_ok "SHA256SUMS" bash -c "cd '$DIR' && sha256sum -c SHA256SUMS"
JS_CNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.ts' -o -name '*.py' \) | wc -l)"
BAK_CNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
if [[ "$JS_CNT" == "0" && "$BAK_CNT" == "0" ]]; then
  PASS=$((PASS + 1))
else
  echo "FAIL: hygiene JS_CNT=$JS_CNT BAK_CNT=$BAK_CNT" >&2
  FAIL=$((FAIL + 1))
fi

echo "SRC_ADAPTERS_UNIFIED_GATE_VERIFY=PASS:$PASS FAIL:$FAIL"
[[ "$FAIL" == "0" ]]
