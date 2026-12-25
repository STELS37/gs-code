#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_physical_posting_gate.elf"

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

# 1. Selftest (17 internal cases)
expect_ok "SELFTEST_OK cases=17" --selftest

# 2. Physical batch increment parity + fail-closed
expect_ok '{"i":7,"old":10,"next":25}' --increment 7 10 15
expect_ok '{"i":1023,"old":4294967295,"next":0}' --increment 1023 4294967295 1
expect_rc 101 --increment 1024 0 1
expect_rc 101 --increment -1 0 1

# 3. Physical lifetime reuse parity (disjoint + aliased + wrapping) + fail-closed
expect_ok '{"i":1,"j":2,"w":10,"aliased":false}' --reuse 1 2 10
expect_ok '{"i":5,"j":5,"w":13,"aliased":true}' --reuse 5 5 10
expect_ok '{"i":1023,"j":1023,"w":2,"aliased":true}' --reuse 1023 1023 4294967295
expect_rc 102 --reuse 0 1024 1

# 4. Posting contract parity + fail-closed
expect_ok '{"can_post":true}' --can-post 1 0 100
expect_ok '{"can_post":true}' --can-post 0 50 100
expect_ok '{"can_post":false}' --can-post 0 100 100
expect_rc 103 --can-post 0 -1 100
expect_rc 103 --can-post 0 10 0

# 5. Usage error
expect_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B8_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
