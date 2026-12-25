#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_accum_cycle_wallet_gate.elf"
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

check_ok "SELFTEST_OK cases=12" --selftest
check_ok '{"idx":6,"diff":54}' --accum-repeat 2 4
check_ok '{"idx":5,"diff":30}' --accum-repeat 0 5
check_rc 144 --accum-repeat 0 -1
check_ok "18" --cycle-alt 4 3
check_ok "24" --cycle-alt 5 3
check_rc 145 --cycle-alt 1001 1
check_ok "14" --cycle-rot 5
check_ok "106" --pulse 4 2
check_ok "65" --debit 100 35
check_rc 146 --debit 10 11
check_ok "35" --checkout 35 100
check_rc 146 --checkout -1 5
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B13_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
