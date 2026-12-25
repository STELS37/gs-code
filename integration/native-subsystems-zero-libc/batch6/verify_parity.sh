#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_greenchat_analytics_gate.elf"

PASS=0
FAIL=0

expect_ok() {
  want="$1"; shift
  if out="$(env -i PATH="" "$BIN" "$@")"; then
    if [ "$out" = "$want" ]; then
      PASS=$((PASS + 1))
    else
      echo "FAIL output mismatch for [$*]: got [$out] want [$want]" >&2
      FAIL=$((FAIL + 1))
    fi
  else
    rc=$?
    echo "FAIL unexpected rc=$rc for [$*]" >&2
    FAIL=$((FAIL + 1))
  fi
}

expect_rc() {
  want_rc="$1"; shift
  set +e
  env -i PATH="" "$BIN" "$@" >/dev/null 2>&1
  rc=$?
  set -e
  if [ "$rc" -eq "$want_rc" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL rc mismatch for [$*]: got $rc want $want_rc" >&2
    FAIL=$((FAIL + 1))
  fi
}

# 1. Selftest (14 internal cases across all 3 contracts)
expect_ok "SELFTEST_OK cases=14" --selftest

# 2. Settlement physical cell kernel parity + fail-closed
expect_ok '{"slot":0,"prev":100,"next":145,"audit":100}' --settlement 0 100 45
expect_ok '{"slot":1023,"prev":4294967295,"next":0,"audit":4294967295}' --settlement 1023 4294967295 1
expect_rc 81 --settlement 1024 0 1
expect_rc 81 --settlement -1 0 1

# 3. Channels relations parity + fail-closed
expect_ok '{"active_members":1,"admin_counts":1,"traffic":1,"escrow_stats":1,"escrow_traffic":1,"governed":1}' --rel-row 1 1 0 1 1 250
expect_ok '{"active_members":0,"admin_counts":0,"traffic":0,"escrow_stats":0,"escrow_traffic":0,"governed":0}' --rel-row 1 1 1 1 0 10
expect_rc 82 --rel-row 2 1 0 1 1 10
expect_rc 82 --rel-row 1 1 0 1 1 -1

# 4. Risk scoring Q16.16 relu*temp parity + fail-closed
expect_ok '{"out_q16":98304}' --relu-temp 65536 98304
expect_ok '{"out_q16":0}' --relu-temp -12345 65536
expect_rc 83 --relu-temp 65536 -1

# 5. Usage error
expect_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B6_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
