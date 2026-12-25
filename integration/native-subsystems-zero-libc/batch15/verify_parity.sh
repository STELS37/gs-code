#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_ledger_synth_keyed_gate.elf"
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

check_ok "SELFTEST_OK cases=11" --selftest
check_ok '{"balance":100,"savings":100,"total":200}' --app-transfer 120 80 0 20
check_rc 150 --app-transfer 120 80 1 20
check_ok '{"balance":70000,"savings":130000}' --synth-transfer 50000
check_rc 151 --synth-transfer 120001
check_ok "22" --synth-score 680
check_ok "10" --synth-score 480
check_ok "6" --synth-score 300
check_ok '{"chosen":7,"total":75}' --keyed-select 1 50 7 25
check_rc 152 --keyed-select 0 50 7 25
check_ok "SPLIT_OK" --keyed-split 492 240
check_rc 152 --keyed-split 492 241
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B15_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
