#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_cmd_vecfold_repair_gate.elf"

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

# 2. native-command parity
expect_ok "42" --cmd answer 0
expect_ok "-99" --cmd identity -99
expect_ok "0" --cmd clamp -5
expect_ok "7" --cmd clamp 7

# 3. native-vector-fold parity + fail-closed
expect_ok '{"a0":11,"a1":23}' --vec-fold packed 1 4 2 2,3
expect_ok '{"a0":16,"a1":10}' --vec-fold accumulated 1 4 0 2,3
expect_ok '{"a0":17,"a1":1}' --vec-fold transform 1 1 1 2,3
expect_ok '{"a0":4,"a1":-3}' --vec-fold last 9 9 0 2,3
expect_rc 122 --vec-fold packed 9223372036854775807 0 2 0
expect_rc 122 --vec-fold invalid 0 0 1 0

# 4. native-visual-repair layout parity + fail-closed
expect_ok '{"same_row":true,"strategy":"overlay_align"}' --repair-layout 400 400 12 812
expect_ok '{"same_row":false,"strategy":"vertical_stack"}' --repair-layout 400 400 12 800
expect_rc 123 --repair-layout 399 400 12 1024

# 5. Usage error
expect_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B10_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
