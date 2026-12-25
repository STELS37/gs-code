#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_gc_compose_chat_gate.elf"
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
check_ok '{"bal":700,"res":500,"locked":350}' --fund 1000 200 50 300
check_rc 162 --fund 100 200 50 101
check_ok "60" --send-msg 0 59
check_rc 163 --send-msg 0 60
check_rc 163 --send-msg 1 5
check_ok '{"queued":10,"delivered":15,"sent":100}' --deliver 20 5 100 90 10
check_rc 164 --deliver 20 5 100 91 10
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B19_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
