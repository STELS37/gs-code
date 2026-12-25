#!/bin/sh
# Zero-JS / Zero-Python parity & negative fail-closed suite for native_linear_app_gate.elf
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN="$DIR/native_linear_app_gate.elf"
PASS=0
FAIL=0

expect_eq() {
  label="$1"
  expected="$2"
  shift 2
  got=$(env -i PATH="" "$BIN" "$@")
  if [ "$got" = "$expected" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL [$label]: expected=$expected got=$got" >&2
    FAIL=$((FAIL + 1))
  fi
}

expect_rc() {
  label="$1"
  expected_rc="$2"
  shift 2
  set +e
  env -i PATH="" "$BIN" "$@" >/dev/null 2>&1
  got_rc=$?
  set -e
  if [ "$got_rc" = "$expected_rc" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL [$label]: expected_rc=$expected_rc got_rc=$got_rc" >&2
    FAIL=$((FAIL + 1))
  fi
}

# 1. Built-in exhaustive selftest (22 cases incl. 10^30+1)
expect_eq "selftest" '{"ok":true,"passed":22,"failed":0}' --selftest

# 2. Diophantine differential parity (verify-diophantine-evolution.mjs)
expect_eq "dio-preserve-1" '{"ok":true,"x":"1","y":"1","tag":11}' --diophantine 2 3 1 1 5 1
expect_eq "dio-solve-0-0-5" '{"ok":true,"x":"-5","y":"5","tag":11}' --diophantine 2 3 0 0 5 1
expect_eq "dio-preserve-neg" '{"ok":true,"x":"-4","y":"3","tag":11}' --diophantine 2 3 -4 3 1 1
expect_eq "dio-disabled" '{"ok":true,"x":"0","y":"0","tag":11}' --diophantine 2 3 0 0 5 0
expect_rc "dio-infeasible-2-4-5" 21 --diophantine 2 4 0 0 5 1
expect_rc "dio-infeasible-6-10-7" 21 --diophantine 6 10 0 0 7 1
expect_rc "dio-infeasible-0-0-1" 21 --diophantine 0 0 0 0 1 1

# 3. Route-v17 differential parity (verify-v17-evolution.mjs)
expect_eq "route-ok-11-5" '{"tag":"Ok","a":"5","b":"6","caller":0}' --route-v17 11 5 1
expect_eq "route-err-neg" '{"tag":"Err","value":"-5","caller":0}' --route-v17 -5 -5 1
expect_eq "route-ok-1e30" '{"tag":"Ok","a":"0","b":"1000000000000000000000000000001","caller":0}' --route-v17 1000000000000000000000000000001 0 1
expect_eq "route-disabled" '{"tag":"Err","value":"0","caller":0}' --route-v17 11 5 0
expect_rc "route-bad-precond" 22 --route-v17 10 5 1
expect_rc "verify-route-eq" 23 --verify-route 12 5 6 6
expect_rc "verify-route-lo" 23 --verify-route 11 5 4 7
expect_rc "verify-route-sum" 23 --verify-route 11 5 5 7
expect_eq "verify-route-ok" '{"ok":true}' --verify-route 11 5 5 6

# 4. Bounded viewport invariants (integration/native-app/viewport.mjs)
expect_eq "viewport-ok" '{"ok":true}' --viewport 12 12 1048576 20000001 1000001 100 111
expect_rc "viewport-zero" 24 --viewport 0 0 800 0 0 0 0
expect_rc "viewport-too-many" 24 --viewport 25 25 800 0 0 0 24
expect_rc "viewport-canvas-mismatch" 24 --viewport 12 11 800 0 0 0 11
expect_rc "viewport-height-overflow" 24 --viewport 12 12 1048577 0 0 0 11

# 5. Bad usage fail-closed
expect_rc "usage-empty" 2
expect_rc "usage-bad-int" 2 --route-v17 abc 5 1

echo "NATIVE_SUBSYSTEMS_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" = "0" ] && [ "$PASS" -gt 0 ]
