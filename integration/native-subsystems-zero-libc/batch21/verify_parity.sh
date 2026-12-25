#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
BIN="$DIR/native_pg_scram_comp_gate.elf"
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

check_ok "SELFTEST_OK cases=14" --selftest
check_ok '{"len":43,"hex":"500000002a0053454c4543542024313a3a696e7434202b2024323a3a696e74340000020000001700000017"}' --pg-frame 64 0 0 0
check_ok '{"len":33,"hex":"42000000200000000100010002000000040000000700000004fffffffd00010001"}' --pg-frame 64 1 7 -3
check_ok '{"len":10,"hex":"45000000090000000000"}' --pg-frame 64 2 0 0
check_ok '{"len":5,"hex":"5300000004"}' --pg-frame 64 3 0 0
check_rc 168 --pg-frame 31 0 0 0
check_rc 168 --pg-frame 64 4 0 0
check_rc 168 --pg-frame 64 1 2147483648 0
check_ok '{"len":0,"name":""}' --scram-binding 0
check_ok '{"len":20,"name":"tls-server-end-point"}' --scram-binding 16
check_ok "1" --scram-auth 1 5
check_rc 169 --scram-auth 1 4
check_ok '{"mode":2,"kind":1}' --comp-mode gzip_compress
check_ok '{"mode":2,"kind":2}' --comp-mode gzip_expand
check_ok '{"mode":1,"kind":3}' --comp-mode zlib_uncompressed
check_rc 170 --comp-mode unknown
check_ok "1" --comp-arena 2048 3 100
check_rc 170 --comp-arena 2047 3 100
check_rc 2 --unknown

echo "NATIVE_SUBSYSTEMS_B21_PARITY=PASS:$PASS FAIL:$FAIL"
[ "$FAIL" -eq 0 ]
