#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_ledger_suite_gate.elf"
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

check_ok "SELFTEST_OK cases=10" --selftest
check_ok '{"balance":70,"savings":80}' --transfer 100 50 0 30
check_rc 147 --transfer 100 50 1 30
check_rc 147 --transfer 100 50 0 101
check_ok '{"balance":80,"savings":70}' --swap 70 80 0
check_rc 147 --swap 70 80 1
check_ok "LAYOUT_OK" --layout 688 400
check_rc 148 --layout 688 401
check_ok '{"balance":750,"savings":450}' --transfer-many 1000 200 0 25 10
check_ok '{"balance":0,"savings":1000000000000}' --transfer-many 1000000000000 0 0 1 1000000000000
check_rc 149 --transfer-many 100 0 0 30 4
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B14_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
