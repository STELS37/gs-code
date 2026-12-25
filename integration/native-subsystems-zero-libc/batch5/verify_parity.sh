#!/bin/sh
# Zero-JS / Zero-Python parity & negative fail-closed suite for Batch 5
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN="$DIR/native_compose_components_gate.elf"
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

# 2. Escrow component
expect_eq "escrow-ok" '{"locked_deals":125000}' --escrow-lock-deal 500000 0 125000
expect_rc "escrow-neg-amount" 71 --escrow-lock-deal 500000 0 -5

# 3. Treasury component
expect_eq "treasury-ok" '{"available":300000,"reserve":300000,"conserved":true}' --treasury-allocate 500000 100000 200000
expect_rc "treasury-overdraft" 72 --treasury-allocate 100 100000 101

# 4. Wallet component
expect_eq "wallet-wd-ok" '{"balance":350000,"withdrawn":150000,"conserved":true}' --wallet-withdraw 500000 0 150000
expect_rc "wallet-wd-overdraft" 73 --wallet-withdraw 100 50 101
expect_eq "wallet-top-ok" '{"balance":750000}' --wallet-top-up 500000 250000
expect_rc "wallet-top-overflow" 74 --wallet-top-up 9223372036854775807 1

echo "NATIVE_SUBSYSTEMS_B5_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" = "0" ] && [ "$PASS" -gt 0 ]
