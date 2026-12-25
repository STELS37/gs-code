#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_proto_routes_gate.elf"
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

check_ok "SELFTEST_OK cases=13" --selftest
check_ok "1" --dns-qtype 4
check_ok "28" --dns-qtype 6
check_rc 165 --dns-qtype 5
check_ok '{"status":200,"mime":"application/json","head_empty":0}' --http-route GET /health
check_ok '{"status":200,"mime":"application/json","head_empty":1}' --http-route HEAD /health
check_ok '{"status":200,"mime":"application/octet-stream","head_empty":0}' --http-route POST /echo
check_ok '{"status":404,"mime":"text/plain","head_empty":0}' --http-route GET /missing
check_ok "1" --ws-reply 64 1196644179 1
check_ok "10" --ws-reply 64 1196644179 9
check_ok "204" --ws-reply 64 1196644179 10
check_rc 167 --ws-reply 63 1196644179 1
check_rc 167 --ws-op 7
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B20_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
