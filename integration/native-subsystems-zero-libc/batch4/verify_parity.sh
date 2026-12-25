#!/bin/sh
# Zero-JS / Zero-Python parity & negative fail-closed suite for Batch 4
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN="$DIR/native_examples_contracts_gate.elf"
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

# 1. Built-in selftest (20 cases)
expect_eq "selftest" '{"ok":true,"passed":20,"failed":0}' --selftest

# 2. greenchat-native-core.gs & greenchat-native-fees.gs
expect_eq "fee-vip-floor" "0" --tier-fee 1 30
expect_eq "fee-vip-mid" "150" --tier-fee 1 200
expect_eq "fee-std-cap" "500" --tier-fee 0 700
expect_eq "conserve-ok" '{"ok":true,"conserved":true}' --escrow-conserve 1000000 125
expect_rc "conserve-bad-bps" 61 --escrow-conserve 1000 501
expect_eq "fill-reserve" "70" --safe-fill 100 150 80
expect_eq "fill-exhausted" "0" --safe-fill 50 80 80
expect_rc "fill-neg" 62 --safe-fill -1 80 10
expect_eq "auth-ok" '{"authorized":true}' --escrow-auth 500 100 200 0
expect_rc "auth-over-limit" 63 --escrow-auth 500 250 200 0
expect_rc "auth-breaker" 63 --escrow-auth 500 100 200 1
expect_eq "slip-ok" '{"within_slippage":true}' --slippage 10000 10050 50
expect_rc "slip-fail" 64 --slippage 10000 10051 50

# 3. native-commerce.gs
expect_eq "settle-ok" '{"conserved":true}' --settle-invariant 120000 80000 110000 90000 500 1500 1000
expect_rc "settle-leak" 65 --settle-invariant 120000 80000 110000 89999 500 1500 1000

echo "NATIVE_SUBSYSTEMS_B4_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" = "0" ] && [ "$PASS" -gt 0 ]
