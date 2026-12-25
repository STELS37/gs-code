#!/bin/sh
# Zero-JS / Zero-Python parity & negative fail-closed suite for Batch 2
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN="$DIR/native_reuse_context_conv_gate.elf"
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

# 1. Built-in selftest (21 cases)
expect_eq "selftest" '{"ok":true,"passed":21,"failed":0}' --selftest

# 2. native-program-object-reuse guard
expect_eq "reuse-integrate" '{"status":"integrated","applied":1,"indexUnchanged":true}' --reuse-guard src/native-store.mjs 0 1 0 0 1 0
expect_eq "reuse-idempotent" '{"status":"integrated","applied":0,"indexUnchanged":true}' --reuse-guard src/native-store.mjs 0 1 0 0 1 1
expect_rc "reuse-unclaimed" 41 --reuse-guard src/native-store.mjs 0 0 0 0 1 0
expect_rc "reuse-conflict" 41 --reuse-guard src/native-store.mjs 0 1 1 0 1 0
expect_rc "reuse-symlink" 42 --reuse-guard src/native-store.mjs 1 1 0 0 1 0
expect_rc "reuse-traversal" 42 --reuse-guard ../escape 0 1 0 0 1 0
expect_rc "reuse-mid-conflict" 43 --reuse-guard src/native-store.mjs 0 1 0 1 1 0
expect_rc "reuse-index-mutated" 44 --reuse-guard src/native-store.mjs 0 1 0 0 0 0

# 3. native-source-context isolation
expect_eq "iso-ok" '{"ok":true,"isolated":true}' --isolation 65534 65534 1 1 0 1
expect_rc "iso-root-uid" 45 --isolation 0 0 1 1 0 1
expect_rc "iso-nonempty-path" 45 --isolation 65534 65534 0 1 0 1
expect_rc "iso-extra-file" 45 --isolation 65534 65534 1 2 0 1
expect_rc "iso-mismatch" 45 --isolation 65534 65534 1 1 0 0

# 4. native-autonomous-convergence worker policy
expect_eq "worker-preview" '{"ok":true,"action":"preview"}' --worker-action preview 1 1
expect_eq "worker-submit-ok" '{"ok":true,"action":"submit"}' --worker-action submit 1 0
expect_rc "worker-submit-blocked" 47 --worker-action submit 1 1
expect_rc "worker-hold-blocked" 47 --worker-action hold-publication 1 1
expect_rc "worker-bad-action" 46 --worker-action drop-all 1 0

echo "NATIVE_SUBSYSTEMS_B2_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" = "0" ] && [ "$PASS" -gt 0 ]
