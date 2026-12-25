#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_curve_mat_logistics_gate.elf"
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

check_ok "SELFTEST_OK cases=8" --selftest
check_ok '{"rx":112,"det":1114112}' --curve 100 12
check_rc 156 --curve 39 0
check_ok "104" --material 120 200 240
check_rc 157 --material -1 200 240
check_rc 157 --material 120 256 240
check_ok "1800" --profit 1 5000 3200
check_ok "0" --profit 0 5000 3200
check_rc 158 --profit 1 -1 100
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B17_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
