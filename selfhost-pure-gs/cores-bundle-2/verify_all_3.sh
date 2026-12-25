#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
SHA_BIN="$DIR/../bin/gs_sha256.elf"

if [ ! -x "$SHA_BIN" ]; then
  echo "MISSING_GS_SHA256=$SHA_BIN" >&2
  exit 1
fi

ok=0
fail=0

while IFS= read -r line || [ -n "$line" ]; do
  [ -z "$line" ] && continue
  exp="${line%% *}"
  rel="${line#*  }"
  got=$("$SHA_BIN" "$DIR/$rel")
  got="${got%% *}"
  if [ "$got" = "$exp" ]; then
    echo "OK: $rel"
    ok=$((ok + 1))
  else
    echo "FAIL: $rel exp=$exp got=$got" >&2
    fail=$((fail + 1))
  fi
done < "$DIR/SHA256SUMS"

if [ "$fail" -ne 0 ]; then
  echo "VERIFY_ALL_3=FAIL ok=$ok fail=$fail" >&2
  exit 1
fi

echo "VERIFY_ALL_3=PASS ok=$ok fail=$fail"
