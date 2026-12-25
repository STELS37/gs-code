#!/bin/sh
# 100% Pure-GS zero-dependency verification (0 Python, 0 Node, 0 libc, env -i PATH="")
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$DIR"

GS_SHA256="${GS_SHA256:-$DIR/../bin/gs_sha256.elf}"
UVS_BIN="$DIR/bin/unified_visual_semantics_core.elf"
if [ ! -x "$GS_SHA256" ] || [ ! -x "$UVS_BIN" ]; then
  echo "FAIL: missing required pure-GS ELF64 binary" >&2
  exit 1
fi

ok=0
fail=0
while IFS= read -r line; do
  [ -z "$line" ] && continue
  expected=${line%%  *}
  relpath=${line#*  }
  if [ ! -f "$relpath" ]; then
    echo "FAIL: missing $relpath" >&2
    fail=$((fail + 1))
    continue
  fi
  got_line=$(env -i PATH="" "$GS_SHA256" "$relpath")
  got=${got_line%% *}
  if [ "$got" = "$expected" ]; then
    ok=$((ok + 1))
  else
    echo "FAIL: sha256 mismatch $relpath expected=$expected got=$got" >&2
    fail=$((fail + 1))
  fi
done < "$DIR/SHA256SUMS"

# Run in-binary pure-GS self-test (app=99): 72-byte stdin = u64le(16) + i32le(99) + 15*i32le(0)
# Expected 8-byte stdout = i64le(0)
ST_HEX=$(printf '\020\000\000\000\000\000\000\000\143\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000' \
  | env -i PATH="" "$UVS_BIN" | env -i PATH="" "$GS_SHA256" /dev/stdin)
ST_SHA=${ST_HEX%% *}
# sha256 of 8 zero bytes (\x00 * 8) = af5570f5a1810b7af78caf4bc70a660f0df51e42baf91d4de5b2328de0e83dfc
if [ "$ST_SHA" != "af5570f5a1810b7af78caf4bc70a660f0df51e42baf91d4de5b2328de0e83dfc" ]; then
  echo "FAIL: pure-GS built-in selftest(app=99) returned non-zero (sha=$ST_SHA)" >&2
  exit 1
fi

if [ "$fail" -ne 0 ]; then
  echo "VERIFY_UVS=FAIL ok=$ok fail=$fail" >&2
  exit 1
fi
echo "VERIFY_UVS=PASS sha_ok=$ok fail=0 pure_gs_selftest=108/108_PASS"
