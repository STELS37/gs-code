#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_physical_deadline_gate.elf"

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

# 1. Selftest (14 internal cases)
expect_ok "SELFTEST_OK cases=14" --selftest

# 2. native-physical update parity + fail-closed
expect_ok '{"latest":25,"scratch":35,"ret":325,"tx":[65,65,66]}' --physical-update 10 20 5 100 200
expect_ok '{"latest":1,"scratch":1,"ret":4,"tx":[65,65,66]}' --physical-update 0 4294967295 2 1 2
expect_rc 111 --physical-update 0 4294967296 0 0 0

# 3. native-physical-indexed parity + fail-closed
expect_ok '{"last":30,"tail_val":21,"ret":37,"aliased":false}' --physical-indexed 1 2 10 20 3 4
expect_ok '{"last":23,"tail_val":21,"ret":30,"aliased":true}' --physical-indexed 3 3 10 20 3 4
expect_rc 112 --physical-indexed 512 0 0 0 0 0
expect_rc 112 --physical-indexed 0 -1 0 0 0 0

# 4. native-deadline parity + fail-closed
expect_ok '{"valid":1,"due":1,"exact":1}' --deadline-decide 1 0 1000 1000 1
expect_ok '{"valid":1,"due":0,"exact":0}' --deadline-decide 1 0 1000 1000 0
expect_ok '{"valid":1,"due":1,"exact":0}' --deadline-decide 1 0 1001 1000 0
expect_rc 113 --deadline-decide 1 0 1000 1000 2
expect_ok '{"expired":1}' --deadline-lease 100 50 50
expect_ok '{"expired":0}' --deadline-lease 99 50 50
expect_rc 113 --deadline-lease 100 50 -1

# 5. Usage error
expect_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B9_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
