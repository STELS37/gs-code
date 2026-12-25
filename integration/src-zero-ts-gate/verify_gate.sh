#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO="$(CDPATH= cd -- "$DIR/../.." && pwd)"
BIN="$DIR/src_zero_ts_gate.elf"
PASS=0
FAIL=0

check_ok() {
  exp="$1"
  shift
  out="$(env -i PATH="" "$BIN" "$@")" || {
    echo "FAIL unexpected rc=$? for [$*]" >&2
    FAIL=$((FAIL + 1))
    return
  }
  if [ "$out" = "$exp" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL [$*]: got [$out], expected [$exp]" >&2
    FAIL=$((FAIL + 1))
  fi
}

check_rc() {
  exp_rc="$1"
  shift
  rc=0
  env -i PATH="" "$BIN" "$@" >/dev/null 2>&1 || rc=$?
  if [ "$rc" -eq "$exp_rc" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL rc [$*]: got $rc, expected $exp_rc" >&2
    FAIL=$((FAIL + 1))
  fi
}

# 1. Selftest
check_ok "SELFTEST_OK ext_rules=10 path_join=2" --selftest

# 2. Full cutover check against live repo
if env -i PATH="" "$BIN" --check-cutover "$REPO"; then
  PASS=$((PASS + 1))
else
  echo "FAIL --check-cutover rc=$?" >&2
  FAIL=$((FAIL + 1))
fi

# 3. Negative fail-closed tests on isolated temp tree
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/selfhost-pure-gs/sub" "$TMP/src/adapters"
printf 'clean\n' > "$TMP/selfhost-pure-gs/sub/ok.gs"
printf 'bad\n' > "$TMP/selfhost-pure-gs/sub/regress.mjs"
check_rc 201 --guard-pure "$TMP/selfhost-pure-gs"
check_rc 201 --check-cutover "$TMP"

rm -f "$TMP/selfhost-pure-gs/sub/regress.mjs"
printf 'print(1)\n' > "$TMP/selfhost-pure-gs/sub/regress.py"
check_rc 201 --guard-pure "$TMP/selfhost-pure-gs"

check_rc 202 --guard-pure /nonexistent-pure-gs-dir
check_rc 202 --scan-src /nonexistent-src-dir
check_rc 2 --unknown

echo "SRC_ZERO_TS_GATE_VERIFY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
