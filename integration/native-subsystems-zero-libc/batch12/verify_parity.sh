#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_state_nonlin_event_gate.elf"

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

# 1. Selftest (12 internal cases)
expect_ok "SELFTEST_OK cases=12" --selftest

# 2. State recurrence parity + fail-closed
expect_ok '{"pos":135,"vel":30}' --motion 10 3
expect_ok '{"pos":90,"vel":20}' --motion 10 2
expect_rc 141 --motion -1 3

# 3. Nonlinear recurrence parity + fail-closed
expect_ok "180" --accum6 5
expect_rc 142 --accum6 1001

# 4. Event recurrence parity + fail-closed
expect_ok "12" --saturated 50 12
expect_rc 143 --saturated -11 12
expect_ok "582" --timed 21
expect_ok "12" --charged 6 3

# 5. Usage error
expect_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B12_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
