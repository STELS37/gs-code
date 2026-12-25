#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/.." && pwd)"
BIN="$DIR/native_subsystems_suite_gate.elf"
PASS=0
FAIL=0

check_ok() {
  exp="$1"
  shift
  out="$(env -i PATH="" "$BIN" "$@")" || {
    echo "FAIL unexpected rc=$? for [$*]" >&2
    FAIL=$((FAIL + 1))
    return
  }
  if [ "$out" = "$exp" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL [$*]: got [$out], expected [$exp]" >&2
    FAIL=$((FAIL + 1))
  fi
}

check_rc() {
  exp_rc="$1"
  shift
  rc=0
  env -i PATH="" "$BIN" "$@" >/dev/null 2>&1 || rc=$?
  if [ "$rc" -eq "$exp_rc" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL rc [$*]: got $rc, expected $exp_rc" >&2
    FAIL=$((FAIL + 1))
  fi
}

# 1. Internal SHA-256 vectors + table invariants
check_ok "SELFTEST_OK sha256_vectors=2 batches=22" --selftest

# 2. Full 22-batch suite verification (size + ELF64 zero-libc + SHA-256 + execve --selftest)
out="$(env -i PATH="" "$BIN" --verify "$ROOT" >/dev/null 2>&1)" && rc=0 || rc=$?
if [ "$rc" -eq 0 ]; then
  PASS=$((PASS + 1))
else
  echo "FAIL --verify rc=$rc" >&2
  FAIL=$((FAIL + 1))
fi

# 3. Verify all 22 batch SHA256SUMS files
SUMS_OK=0
if (cd "$ROOT" && sha256sum -c SHA256SUMS >/dev/null 2>&1); then
  SUMS_OK=$((SUMS_OK + 1))
fi
i=2
while [ "$i" -le 22 ]; do
  if (cd "$ROOT/batch$i" && sha256sum -c SHA256SUMS >/dev/null 2>&1); then
    SUMS_OK=$((SUMS_OK + 1))
  fi
  i=$((i + 1))
done
if [ "$SUMS_OK" -eq 22 ]; then
  PASS=$((PASS + 1))
else
  echo "FAIL batch SHA256SUMS: $SUMS_OK/22 OK" >&2
  FAIL=$((FAIL + 1))
fi

# 4. Negative fail-closed tests
check_rc 181 --verify-one /nonexistent-root 1
check_rc 2 --verify-one "$ROOT" 0
check_rc 2 --verify-one "$ROOT" 23
check_rc 2 --unknown

# 5. Tampered SHA-256 negative test on isolated temp copy of batch22
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/batch22"
cp "$ROOT/batch22/native_tensor_graphs_gate.elf" "$TMP/batch22/native_tensor_graphs_gate.elf"
# Flip 1 byte in padding/tail area while preserving exact file size and ELF header
printf '\377' | dd of="$TMP/batch22/native_tensor_graphs_gate.elf" bs=1 seek=9300 count=1 conv=notrunc >/dev/null 2>&1
check_rc 183 --verify-one "$TMP" 22

echo "UNIFIED_GATE_VERIFY=PASS:$PASS FAIL:$FAIL BATCH_SHA256SUMS:$SUMS_OK/22"
[ "$FAIL" -eq 0 ]
