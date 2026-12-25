#!/bin/sh
# Zero-JS / Zero-Python parity & negative fail-closed suite for Batch 3
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN="$DIR/native_compiler_examples_gate.elf"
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

# 1. Built-in exhaustive selftest (270 cases incl. all 261 greenchat.mjs points)
expect_eq "selftest" '{"ok":true,"passed":270,"failed":0}' --selftest

# 2. greenchat.mjs ascii_lower CLI parity
expect_eq "lower-A" "97" --ascii-lower 65
expect_eq "lower-Z" "122" --ascii-lower 90
expect_eq "lower-a" "97" --ascii-lower 97
expect_eq "lower-below" "64" --ascii-lower 64
expect_eq "lower-above" "91" --ascii-lower 91
expect_eq "lower-min-i64" "-9223372036854775808" --ascii-lower -9223372036854775808
expect_eq "lower-max-i64" "9223372036854775807" --ascii-lower 9223372036854775807
expect_eq "lower-unicode" "1114111" --ascii-lower 1114111

# 3. greenchat.mjs 8-byte LE wire ABI parity ('A' = 0x41 -> 'a' = 0x61)
wire_got=$(printf '\101\000\000\000\000\000\000\000' | env -i PATH="" "$BIN" --ascii-lower-wire | od -An -tx1 | tr -d ' \n')
if [ "$wire_got" = "6100000000000000" ]; then
  PASS=$((PASS + 1))
else
  echo "FAIL [wire-A]: expected=6100000000000000 got=$wire_got" >&2
  FAIL=$((FAIL + 1))
fi
set +e
printf '\101\000' | env -i PATH="" "$BIN" --ascii-lower-wire >/dev/null 2>&1
short_rc=$?
set -e
if [ "$short_rc" = "3" ]; then PASS=$((PASS + 1)); else FAIL=$((FAIL + 1)); fi

# 4. verify.mjs syscall/isolation & fault contracts
expect_eq "compiler-ok" '{"ok":true}' --verify-compiler-contract 1 1 2 1 0 0 1
expect_rc "compiler-clone" 51 --verify-compiler-contract 1 1 2 1 1 0 1
expect_rc "compiler-nonempty-root" 51 --verify-compiler-contract 1 1 2 1 0 0 0
expect_eq "fault-ok" '{"ok":true}' --verify-fault 1 4
expect_rc "fault-bad-enomem" 52 --verify-fault 1 1
expect_eq "answer-ok" '{"ok":true,"result":42}' --answer-contract 42
expect_rc "answer-bad" 53 --answer-contract 41

echo "NATIVE_SUBSYSTEMS_B3_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" = "0" ] && [ "$PASS" -gt 0 ]
