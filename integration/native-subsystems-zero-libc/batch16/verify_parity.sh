#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_geom_apps_gate.elf"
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
check_ok '{"dir":1024,"tx":-30,"ty":50}' --affine 50 0 10
check_ok '{"dir":-1024,"tx":-40,"ty":50}' --affine 50 1 0
check_rc 153 --affine 19 0 0
check_ok '{"end":120,"left":114,"right":126}' --vector 40
check_rc 154 --vector -1
check_ok '{"bx":76,"mx":28}' --path 64 12
check_rc 155 --path 31 0
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B16_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
