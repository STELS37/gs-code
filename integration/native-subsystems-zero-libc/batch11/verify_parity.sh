#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_recurrence_machine_gate.elf"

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

# 1. Selftest (19 internal cases)
expect_ok "SELFTEST_OK cases=19" --selftest

# 2. Recurrence closed-form parity + fail-closed
expect_ok "144" --rec square 12 0 0
expect_ok "499999999500000000" --rec huge_triangle 1000000000 0 0
expect_ok "30" --rec captured 5 2 10
expect_rc 131 --rec square -1 0 0

# 3. Machine identity parity + fail-closed
expect_ok "120" --cross 10 3 0
expect_rc 132 --cross 1024 0 0

# 4. Machine-control parity + fail-closed
expect_ok "17" --exact-wide -1
expect_ok "9" --exact-wide 0
expect_ok "42" --magnitude -42
expect_rc 133 --magnitude -2147483648
expect_ok "13" --high-threshold 4294967296
expect_ok "29" --high-threshold 4294967297

# 5. Usage error
expect_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B11_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
