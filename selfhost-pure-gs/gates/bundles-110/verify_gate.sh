#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/../.." && pwd)"
BIN="$DIR/bundles_110_suite_gate.elf"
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

# 1. Internal SHA-256 vectors + ELF guard
check_ok "SELFTEST_OK sha256_vectors=2 elf_guard=1 bundles=110" --selftest

# 2. Full 110-bundle verification (SHA256SUMS + ELF64 headers + execve empty envp)
if env -i PATH="" "$BIN" --verify "$ROOT"; then
  PASS=$((PASS + 1))
else
  echo "FAIL --verify rc=$?" >&2
  FAIL=$((FAIL + 1))
fi

# 3. Negative fail-closed tests
check_rc 191 --verify-one /nonexistent-root 1
check_rc 2 --verify-one "$ROOT" 0
check_rc 2 --verify-one "$ROOT" 111
check_rc 2 --unknown

# 4. Tampered SHA-256 negative test on isolated temp copy of cores-bundle-1
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -a "$ROOT/cores-bundle-1" "$TMP/cores-bundle-1"
printf 'x' >> "$TMP/cores-bundle-1/MANIFEST.md"
check_rc 193 --verify-one "$TMP" 1

# 5. Bad-ELF negative test (matching SHA256SUMS but invalid ELF header)
rm -rf "$TMP/cores-bundle-1/bin"
mkdir -p "$TMP/cores-bundle-1/bin"
printf 'not-an-elf' > "$TMP/cores-bundle-1/bin/fake.elf"
(cd "$TMP/cores-bundle-1" && sha256sum bin/fake.elf > SHA256SUMS)
check_rc 192 --verify-one "$TMP" 1

echo "BUNDLES_110_GATE_VERIFY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
