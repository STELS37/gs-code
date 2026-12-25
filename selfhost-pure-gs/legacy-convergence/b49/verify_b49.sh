#!/bin/sh
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
cd "$DIR"

pack16() {
  for v in "$@"; do
    n="$v"
    i=0
    while [ "$i" -lt 8 ]; do
      b=$(( n & 255 ))
      printf "\\$(printf '%03o' "$b")"
      n=$(( n >> 8 ))
      i=$(( i + 1 ))
    done
  done
  rem=$(( 16 - $# ))
  while [ "$rem" -gt 0 ]; do
    printf '\000\000\000\000\000\000\000\000'
    rem=$(( rem - 1 ))
  done
}

PASS=0
FAIL=0

check() {
  elf="bin/$1"; exp_rc="$2"; exp_val="$3"; shift 3
  set +e
  raw=$(pack16 "$@" | env -i PATH="" "$elf" | od -An -td8 | tr -d ' \n')
  rc=$?
  set -e
  if [ "$exp_rc" -ne 0 ]; then
    if [ "$rc" -eq "$exp_rc" ]; then
      PASS=$((PASS + 1))
    else
      echo "FAIL $elf args=$* rc=$rc exp_rc=$exp_rc"
      FAIL=$((FAIL + 1))
    fi
  else
    if [ "$rc" -eq 0 ] && [ "$raw" = "$exp_val" ]; then
      PASS=$((PASS + 1))
    else
      echo "FAIL $elf args=$* rc=$rc got=$raw exp=$exp_val"
      FAIL=$((FAIL + 1))
    fi
  fi
}

check_neg() {
  elf="bin/$1"; shift
  if pack16 "$@" | env -i PATH="" "$elf" >/dev/null 2>&1; then
    echo "FAIL $elf neg args=$* expected rc=3 got rc=0"
    FAIL=$((FAIL + 1))
  else
    rc=$?
    if [ "$rc" -eq 3 ]; then
      PASS=$((PASS + 1))
    else
      echo "FAIL $elf neg args=$* expected rc=3 got rc=$rc"
      FAIL=$((FAIL + 1))
    fi
  fi
}

# gs_http_wallet_api_core.elf (examples/http-wallet/frontend/api.ts)
check gs_http_wallet_api_core.elf 0 4901 0
check gs_http_wallet_api_core.elf 0 1 1 200
check gs_http_wallet_api_core.elf 0 1 1 204
check gs_http_wallet_api_core.elf 0 1 1 299
check gs_http_wallet_api_core.elf 0 0 1 199
check gs_http_wallet_api_core.elf 0 0 1 300
check gs_http_wallet_api_core.elf 0 0 1 404
check gs_http_wallet_api_core.elf 0 0 1 500
check gs_http_wallet_api_core.elf 0 1 2 0
check gs_http_wallet_api_core.elf 0 1 2 1500
check gs_http_wallet_api_core.elf 0 420 3 200 1 420
check gs_http_wallet_api_core.elf 0 0 3 200 1 0
check gs_http_wallet_api_core.elf 0 -2 3 200 0 420
check gs_http_wallet_api_core.elf 0 -1 3 503 1 420
check gs_http_wallet_api_core.elf 0 -1 99

# gs_http_wallet_view_core.elf (examples/http-wallet/frontend/view.ts)
check gs_http_wallet_view_core.elf 0 4902 0
check gs_http_wallet_view_core.elf 0 420 1 200 1 420
check gs_http_wallet_view_core.elf 0 0 1 200 1 0
check gs_http_wallet_view_core.elf 0 -1 1 200 0 420
check gs_http_wallet_view_core.elf 0 -1 1 404 1 420
check gs_http_wallet_view_core.elf 0 1 2 0
check gs_http_wallet_view_core.elf 0 1 2 9
check gs_http_wallet_view_core.elf 0 2 2 10
check gs_http_wallet_view_core.elf 0 3 2 999
check gs_http_wallet_view_core.elf 0 4 2 1000
check gs_http_wallet_view_core.elf 0 6 2 123456
check gs_http_wallet_view_core.elf 0 1 3 200 0
check gs_http_wallet_view_core.elf 0 1 3 201 999
check gs_http_wallet_view_core.elf 0 0 3 500 10
check gs_http_wallet_view_core.elf 0 -1 99

# gs_wallet_ledger_core.elf (examples/wallet/ledger.ts)
check gs_wallet_ledger_core.elf 0 4903 0
check gs_wallet_ledger_core.elf 0 1 1 100 0
check gs_wallet_ledger_core.elf 0 1 1 100 40
check gs_wallet_ledger_core.elf 0 1 1 100 100
check gs_wallet_ledger_core.elf 0 0 1 100 101
check gs_wallet_ledger_core.elf 0 100 2 100 0
check gs_wallet_ledger_core.elf 0 60 2 100 40
check gs_wallet_ledger_core.elf 0 0 2 100 100
check gs_wallet_ledger_core.elf 0 -1 2 100 101
check gs_wallet_ledger_core.elf 0 -1 99

# gs_wallet_transfer_core.elf (examples/wallet/transfer.ts)
check gs_wallet_transfer_core.elf 0 4904 0
check gs_wallet_transfer_core.elf 0 1 1 500 0
check gs_wallet_transfer_core.elf 0 1 1 500 250
check gs_wallet_transfer_core.elf 0 1 1 500 500
check gs_wallet_transfer_core.elf 0 0 1 500 501
check gs_wallet_transfer_core.elf 0 500 2 500 0
check gs_wallet_transfer_core.elf 0 250 2 500 250
check gs_wallet_transfer_core.elf 0 0 2 500 500
check gs_wallet_transfer_core.elf 0 -1 2 500 501
check gs_wallet_transfer_core.elf 0 -1 99

# gs_wallet_view_core.elf (examples/wallet/view.ts)
check gs_wallet_view_core.elf 0 4905 0
check gs_wallet_view_core.elf 0 75 1 100 25
check gs_wallet_view_core.elf 0 0 1 100 100
check gs_wallet_view_core.elf 0 -1 1 100 101
check gs_wallet_view_core.elf 0 3 2 1000 1
check gs_wallet_view_core.elf 0 2 2 100 25
check gs_wallet_view_core.elf 0 1 2 100 100
check gs_wallet_view_core.elf 0 -1 2 100 101
check gs_wallet_view_core.elf 0 1 3 100 25
check gs_wallet_view_core.elf 0 1 3 100 100
check gs_wallet_view_core.elf 0 0 3 100 101
check gs_wallet_view_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1; explicit -1 guard on negative s2)
check_neg gs_http_wallet_api_core.elf 2 -1
check_neg gs_http_wallet_view_core.elf 2 -5
check gs_wallet_ledger_core.elf 0 -1 2 100 -10
check_neg gs_wallet_transfer_core.elf 2 -100 10
check gs_wallet_view_core.elf 0 -1 1 50 -1

echo "GS_LC_B49_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
