#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$DIR"

GS_SHA256="${GS_SHA256:-$DIR/../bin/gs_sha256.elf}"
if [ ! -x "$GS_SHA256" ]; then
  echo "FAIL: gs_sha256.elf not executable at $GS_SHA256" >&2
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

if [ "$fail" -ne 0 ]; then
  echo "VERIFY_UVS=FAIL ok=$ok fail=$fail" >&2
  exit 1
fi
echo "VERIFY_UVS=PASS ok=$ok fail=$fail"
