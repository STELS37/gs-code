#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
RT="$REPO/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gs_iv_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_integration_verify_core.c" -o "$BUILD_TMP/gs_integration_verify_core.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_integration_verify_core.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_integration_verify_core.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b2.elf"

H1="$(sha256sum "$BUILD_TMP/b1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true sha256=$H1"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_integration_verify_core.elf"
chmod 0755 "$DIR/gs_integration_verify_core.elf"

INTERP="$(readelf -l "$DIR/gs_integration_verify_core.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_integration_verify_core.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_integration_verify_core.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$DIR/gs_integration_verify_core.elf" --selftest
env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-all "$REPO"

# Negative & O_NOFOLLOW symlink tests in isolated temp dir
NEG="$BUILD_TMP/neg"
mkdir -p "$NEG"
echo "hello" > "$NEG/a.txt"
HA="$(sha256sum "$NEG/a.txt" | awk '{print $1}')"
echo "$HA  a.txt" > "$NEG/SHA256SUMS"

env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-dir "$NEG" > /dev/null

# 1. Tampered byte -> rc=20
echo "hellX" > "$NEG/a.txt"
if env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-dir "$NEG" >/dev/null 2>&1; then
  echo "FAIL: tampered accepted" >&2; exit 1
else
  [ $? -eq 20 ] || { echo "FAIL: unexpected tamper rc" >&2; exit 1; }
fi
echo "hello" > "$NEG/a.txt"

# 2. Symlink replacing pinned file -> O_NOFOLLOW rc=10
mv "$NEG/a.txt" "$NEG/a.real"
ln -s "$NEG/a.real" "$NEG/a.txt"
if env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-dir "$NEG" >/dev/null 2>&1; then
  echo "FAIL: symlink accepted" >&2; exit 1
else
  [ $? -eq 10 ] || { echo "FAIL: unexpected symlink rc" >&2; exit 1; }
fi
rm -f "$NEG/a.txt"
mv "$NEG/a.real" "$NEG/a.txt"

# 3. Missing pinned file -> rc=10
rm -f "$NEG/a.txt"
if env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-dir "$NEG" >/dev/null 2>&1; then
  echo "FAIL: missing accepted" >&2; exit 1
else
  [ $? -eq 10 ] || { echo "FAIL: unexpected missing rc" >&2; exit 1; }
fi
echo "hello" > "$NEG/a.txt"

# 4. Path traversal entry -> rc=19
echo "$HA  ../escape.txt" > "$NEG/SHA256SUMS"
if env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-dir "$NEG" >/dev/null 2>&1; then
  echo "FAIL: traversal accepted" >&2; exit 1
else
  [ $? -eq 19 ] || { echo "FAIL: unexpected traversal rc" >&2; exit 1; }
fi

# 5. Non-ELF64 magic -> rc=15
echo "NOT_ELF_DATA" > "$NEG/bad.elf"
HB="$(sha256sum "$NEG/bad.elf" | awk '{print $1}')"
echo "$HB  bad.elf" > "$NEG/SHA256SUMS"
if env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-dir "$NEG" >/dev/null 2>&1; then
  echo "FAIL: non-elf accepted" >&2; exit 1
else
  [ $? -eq 15 ] || { echo "FAIL: unexpected non-elf rc" >&2; exit 1; }
fi

# 6. Bad argc / unknown mode -> rc=2
if env -i PATH="" "$DIR/gs_integration_verify_core.elf" verify-dir >/dev/null 2>&1; then
  echo "FAIL: bad argc accepted" >&2; exit 1
else
  [ $? -eq 2 ] || { echo "FAIL: unexpected argc rc" >&2; exit 1; }
fi
if env -i PATH="" "$DIR/gs_integration_verify_core.elf" bogus "$NEG" >/dev/null 2>&1; then
  echo "FAIL: bogus mode accepted" >&2; exit 1
else
  [ $? -eq 2 ] || { echo "FAIL: unexpected mode rc" >&2; exit 1; }
fi

echo "NEG_FAIL_CLOSED=7/7 PASS"

(
  cd "$DIR"
  sha256sum gs_integration_verify_core.c build_and_test.sh gs_integration_verify_core.elf > SHA256SUMS
  sha256sum -c SHA256SUMS | wc -l | awk '{print "SHA256SUMS_OK=" $1}'
)

echo "JS_MJS_COUNT=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
echo "MCPBACKUP_COUNT=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
