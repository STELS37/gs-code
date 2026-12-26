#!/bin/sh
# Pure-GS zero-Python provenance receipt verifier (lazy tmp gs_sha256.elf + sha256sum fallback).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
SUMS="$DIR/RECEIPTS_SHA256SUMS"
SHA_BIN="$REPO_ROOT/selfhost-pure-gs/bin/gs_sha256.elf"
CAS_BIN="$REPO_ROOT/.gs-cache/cas/gs_sha256.elf"
SHA_SRC="$REPO_ROOT/selfhost-pure-gs/src/gs_sha256_cli_pure.gs"
TMP_DIR=""
cleanup() { [ -n "$TMP_DIR" ] && rm -rf "$TMP_DIR"; }
trap cleanup EXIT

if [ ! -x "$SHA_BIN" ]; then
  if [ -x "$CAS_BIN" ]; then
    SHA_BIN="$CAS_BIN"
  elif [ -f "$SHA_SRC" ] && [ -x "$REPO_ROOT/bootstrap/gs-seed.x86_64.elf" ]; then
    TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/gs-prov-sha.XXXXXX")
    SHA_BIN="$TMP_DIR/gs_sha256.elf"
    "$REPO_ROOT/bootstrap/gs-seed.x86_64.elf" --det-compile "$SHA_SRC" "$SHA_BIN" >/dev/null || SHA_BIN=""
    [ -n "$SHA_BIN" ] && [ -f "$SHA_BIN" ] && chmod +x "$SHA_BIN"
  else
    SHA_BIN=""
  fi
fi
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
  got=""
  if [ -n "$SHA_BIN" ] && [ -x "$SHA_BIN" ]; then
    out=$("$SHA_BIN" "$target" </dev/null 2>/dev/null || true)
    got=${out%% *}
  fi
  if [ -z "$got" ]; then
    out=$(sha256sum "$target")
    got=${out%% *}
  fi
  if [ "$got" = "$exp" ]; then
    PASS=$((PASS + 1))
  else
    echo "BAD $rel exp=$exp got=$got" >&2
    FAIL=$((FAIL + 1))
  fi
done < "$SUMS"

echo "GS_PROVENANCE_RECEIPTS=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" = "0" ] && [ "$PASS" -gt 0 ]
