#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_accum_order_affine_gate.elf"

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

# 1. Selftest (16 internal cases)
expect_ok "SELFTEST_OK cases=16" --selftest

# 2. Accumulator nonlinear recurrence parity + fail-closed
expect_ok '{"total":55,"index":6}' --accum 5
expect_ok '{"total":385,"index":11}' --accum 10
expect_rc 91 --accum -1

# 3. Order booking conservation parity + fail-closed
expect_ok '{"available":95000,"booked":25000,"order_value":25000}' --order-book 120000 0 25000
expect_rc 92 --order-book 50 0 51
expect_rc 92 --order-book 100 0 -1

# 4. Affine fold parity + fail-closed
expect_ok '{"mode":"pack","out":3263}' --affine-fold pack 10 0 2,5,1
expect_ok '{"mode":"transform","out":31}' --affine-fold transform 2 1 2,5,1
expect_ok '{"mode":"power","out":54}' --affine-fold power 3 2 2,5,1
expect_rc 93 --affine-fold power 2 9223372036854775807 0
expect_rc 93 --affine-fold bogus 1 0 1

# 5. Usage error
expect_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B7_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
