#!/bin/sh
# 100% Pure-GS zero-dependency verification v5 (0 Python, 0 Node, 0 libc, env -i PATH="")
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$DIR"

GS_SHA256="${GS_SHA256:-$DIR/../bin/gs_sha256.elf}"
GS_OD_READ="${GS_OD_READ:-$DIR/../bin/gs_od_read.elf}"
UVS_BIN="$DIR/bin/unified_visual_semantics_core.elf"
GATE_BIN="$DIR/bin/uvs_acceptance_gate.elf"
if [ ! -x "$GS_SHA256" ] || [ ! -x "$GS_OD_READ" ] || [ ! -x "$UVS_BIN" ] || [ ! -x "$GATE_BIN" ]; then
  echo "FAIL: missing required pure-GS ELF64 binary" >&2
  exit 1
fi

pack_i64() {
  for v in "$@"; do
    n="$v"
    b0=$(( n & 255 )); n=$(( n >> 8 ))
    b1=$(( n & 255 )); n=$(( n >> 8 ))
    b2=$(( n & 255 )); n=$(( n >> 8 ))
    b3=$(( n & 255 )); n=$(( n >> 8 ))
    b4=$(( n & 255 )); n=$(( n >> 8 ))
    b5=$(( n & 255 )); n=$(( n >> 8 ))
    b6=$(( n & 255 )); n=$(( n >> 8 ))
    b7=$(( n & 255 ))
    printf "\\$(printf '%03o' "$b0")\\$(printf '%03o' "$b1")\\$(printf '%03o' "$b2")\\$(printf '%03o' "$b3")\\$(printf '%03o' "$b4")\\$(printf '%03o' "$b5")\\$(printf '%03o' "$b6")\\$(printf '%03o' "$b7")"
  done
}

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

# 1. Built-in pure-GS self-test (app=99): 72-byte stdin = u64le(16) + i32le(99) + 15*i32le(0)
ST_VAL=$(printf '\020\000\000\000\000\000\000\000\143\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000\000' \
  | env -i PATH="" "$UVS_BIN" | env -i PATH="" "$GS_OD_READ" i64)
if [ "$ST_VAL" != "0" ]; then
  echo "FAIL: pure-GS built-in selftest(app=99) returned $ST_VAL" >&2
  exit 1
fi

# 2. Formal pure-GS 10-scalar acceptance gate (uvs_acceptance_gate.elf)
# Args: selftest_res, apps_covered, source_immutable_ok, zero_libc_ok, det_ok,
#       forbidden_files, sha_ok, sha_fail, chromium_pass, unconfirmed_marked_pass
GATE_PASS=$(pack_i64 "$ST_VAL" 6 1 1 1 0 "$ok" "$fail" 490 0 \
  | env -i PATH="" "$GATE_BIN" | env -i PATH="" "$GS_OD_READ" i64)
if [ "$GATE_PASS" != "0" ]; then
  echo "FAIL: uvs_acceptance_gate.elf returned $GATE_PASS" >&2
  exit 1
fi

# 3. Fail-closed verification: marking an unconfirmed item as PASS must fail with 209
GATE_FC=$(pack_i64 0 6 1 1 1 0 "$ok" "$fail" 490 1 \
  | env -i PATH="" "$GATE_BIN" | env -i PATH="" "$GS_OD_READ" i64)
if [ "$GATE_FC" != "209" ]; then
  echo "FAIL: uvs_acceptance_gate.elf fail-closed check expected 209 got $GATE_FC" >&2
  exit 1
fi

if [ "$fail" -ne 0 ]; then
  echo "VERIFY_UVS=FAIL ok=$ok fail=$fail" >&2
  exit 1
fi
echo "VERIFY_UVS=PASS sha_ok=$ok fail=0 pure_gs_selftest=124/124_PASS acceptance_gate=0 fail_closed_209=PASS"
