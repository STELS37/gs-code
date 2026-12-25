#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_tensor_graphs_gate.elf"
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

check_ok "SELFTEST_OK cases=10" --selftest
check_ok '{"logits_bytes":64,"attn_bytes":128}' --attn-shapes 4 8 4 8 4 8
check_rc 171 --attn-shapes 4 8 4 7 4 8
check_rc 171 --attn-shapes 4 8 4 8 5 8
check_rc 171 --attn-shapes 0 8 4 8 4 8
check_ok '{"q_bytes":48,"out_bytes":36,"allowed":6}' --transformer-shapes 3 4 4 5 4 5 3 1 0
check_ok '{"q_bytes":48,"out_bytes":36,"allowed":12}' --transformer-shapes 3 4 4 5 4 5 3 1 2
check_rc 172 --transformer-shapes 3 4 3 5 4 5 3 1 0
check_rc 172 --transformer-shapes 3 4 4 5 4 5 3 0 0
check_rc 172 --transformer-shapes 3 4 4 5 4 5 3 1 -1
check_ok "10000;11000;11100" --causal-mask 3 5 0
check_ok "11100;11110;11111" --causal-mask 3 5 2
check_rc 172 --causal-mask 3 5 6
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B22_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
