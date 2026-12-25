#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$DIR/../../.." && pwd)"
RT_DIR="$REPO_ROOT/selfhost-pure-gs/runtime"
NAME="http_suite_gate"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

build_once() {
  local out_dir="$1"
  for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
    as --64 "$RT_DIR/$mod.s" -o "$out_dir/$mod.o"
  done
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -Os -Wall -Wextra -Werror "$DIR/$NAME.c" -o "$out_dir/$NAME.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$out_dir/$NAME.o" "$out_dir"/gs_rt_*.o -o "$out_dir/$NAME.elf"
}

build_once "$TMP1"
build_once "$TMP2"

H1="$(sha256sum "$TMP1/$NAME.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP2/$NAME.elf" | awk '{print $1}')"
[ "$H1" = "$H2" ]
cp "$TMP1/$NAME.elf" "$DIR/$NAME.elf"
chmod 755 "$DIR/$NAME.elf"

echo "DET=true SHA256=$H1 SIZE=$(stat -c%s "$DIR/$NAME.elf")"

INTERP_CNT=$(readelf -l "$DIR/$NAME.elf" | grep -c 'INTERP' || true)
DYN_CNT=$(readelf -S "$DIR/$NAME.elf" | grep -c 'DYNAMIC' || true)
NEEDED_CNT=$(readelf -d "$DIR/$NAME.elf" 2>/dev/null | grep -c 'NEEDED' || true)
echo "INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
[ "$INTERP_CNT" -eq 0 ] && [ "$DYN_CNT" -eq 0 ] && [ "$NEEDED_CNT" -eq 0 ]

env -i PATH="" "$DIR/$NAME.elf" --self-test-negative
env -i PATH="" "$DIR/$NAME.elf" --root "$REPO_ROOT/integration/http-zero-libc"
env -i PATH="" "$DIR/$NAME.elf" --root "$REPO_ROOT/integration/http-zero-libc" --json

NEG_PASS=0
# 1. Symlink rejected (O_NOFOLLOW -> -1)
ln -s "$REPO_ROOT/integration/http-zero-libc/gs_greenchat_http_contracts.elf" "$TMP1/sym.elf"
if env -i PATH="" "$DIR/$NAME.elf" --check-file "$TMP1/sym.elf" 10408 >/dev/null 2>&1; then
  echo "NEG_FAIL symlink accepted"; exit 1
else
  NEG_PASS=$((NEG_PASS + 1))
fi

# 2. Non-executable regular file rejected (fstat exec bit -> -4)
cp "$REPO_ROOT/integration/http-zero-libc/gs_greenchat_http_contracts.elf" "$TMP1/noexec.elf"
chmod 644 "$TMP1/noexec.elf"
if env -i PATH="" "$DIR/$NAME.elf" --check-file "$TMP1/noexec.elf" 10408 >/dev/null 2>&1; then
  echo "NEG_FAIL noexec accepted"; exit 1
else
  NEG_PASS=$((NEG_PASS + 1))
fi

# 3. Wrong size rejected (fstat st_size -> -6)
if env -i PATH="" "$DIR/$NAME.elf" --check-file "$REPO_ROOT/integration/http-zero-libc/gs_greenchat_http_contracts.elf" 10409 >/dev/null 2>&1; then
  echo "NEG_FAIL wrong size accepted"; exit 1
else
  NEG_PASS=$((NEG_PASS + 1))
fi

# 4. Wrong SHA-256 rejected (gs_sha256 -> -20)
if env -i PATH="" "$DIR/$NAME.elf" --check-file "$REPO_ROOT/integration/http-zero-libc/gs_greenchat_http_contracts.elf" 10408 "0000000000000000000000000000000000000000000000000000000000000000" >/dev/null 2>&1; then
  echo "NEG_FAIL wrong sha256 accepted"; exit 1
else
  NEG_PASS=$((NEG_PASS + 1))
fi

# 5. Directory rejected (S_ISREG -> -3)
if env -i PATH="" "$DIR/$NAME.elf" --check-file "$TMP1" 0 >/dev/null 2>&1; then
  echo "NEG_FAIL directory accepted"; exit 1
else
  NEG_PASS=$((NEG_PASS + 1))
fi

echo "NEGATIVE_FS_TESTS=$NEG_PASS/5 PASS"

JS_MJS_COUNT=$(find "$DIR" -maxdepth 1 \( -name '*.js' -o -name '*.mjs' \) | wc -l)
MCPBACKUP_COUNT=$(find "$DIR" -maxdepth 1 -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$JS_MJS_COUNT MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
[ "$JS_MJS_COUNT" -eq 0 ] && [ "$MCPBACKUP_COUNT" -eq 0 ]

(
  cd "$DIR"
  sha256sum "$NAME.c" "$NAME.elf" verify_gate.sh MANIFEST.md > SHA256SUMS
  sha256sum -c SHA256SUMS
)
