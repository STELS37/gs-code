#!/bin/sh
# Pure-GS zero-Python provenance receipt verifier using ../bin/gs_sha256.elf.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
SHA_BIN="$REPO_ROOT/selfhost-pure-gs/bin/gs_sha256.elf"
SUMS="$DIR/RECEIPTS_SHA256SUMS"

[ -x "$SHA_BIN" ] || { echo "MISSING_SHA_BIN=$SHA_BIN" >&2; exit 1; }
[ -f "$SUMS" ] || { echo "MISSING_SUMS=$SUMS" >&2; exit 1; }

PASS=0
FAIL=0
while IFS= read -r line || [ -n "$line" ]; do
  [ -n "$line" ] || continue
  exp=${line%% *}
  rest=${line#*" "}
  rel=${rest# }
  target="$REPO_ROOT/$rel"
  if [ ! -f "$target" ]; then
    echo "MISS $rel" >&2
    FAIL=$((FAIL + 1))
    continue
  fi
  set -- $("$SHA_BIN" "$target")
  got="$1"
  if [ "$got" = "$exp" ]; then
    PASS=$((PASS + 1))
  else
    echo "BAD $rel exp=$exp got=$got" >&2
    FAIL=$((FAIL + 1))
  fi
done < "$SUMS"

echo "GS_PROVENANCE_RECEIPTS=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" = "0" ] && [ "$PASS" -gt 0 ]
