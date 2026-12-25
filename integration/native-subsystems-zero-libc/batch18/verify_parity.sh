#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_gc_apps_gate.elf"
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
check_ok '{"avail":245,"escrow":50,"fees":15}' --wallet-release 100 200 10 0 150 5
check_rc 159 --wallet-release 100 200 10 1 150 5
check_ok '{"qa":696,"qe":100,"base":12,"fees":24}' --exchange-fill 500 300 10 20 0 200 4 2
check_rc 160 --exchange-fill 500 300 10 20 1 200 4 2
check_ok "GOV_FEE_OK" --gov-fee 50 3 75 3
check_rc 161 --gov-fee 50 3 75 2
check_rc 161 --gov-fee 50 3 201 3
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B18_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
