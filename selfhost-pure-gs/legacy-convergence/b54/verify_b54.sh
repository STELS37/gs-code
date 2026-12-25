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

# gs_gse4_http_json_client_core.elf (bindings/gse4/gse4_http_json_client.mjs)
check gs_gse4_http_json_client_core.elf 0 5401 0
check gs_gse4_http_json_client_core.elf 0 1196639540 1
check gs_gse4_http_json_client_core.elf 0 200 2 0
check gs_gse4_http_json_client_core.elf 0 400 2 1
check gs_gse4_http_json_client_core.elf 0 413 2 3
check gs_gse4_http_json_client_core.elf 0 403 2 5
check gs_gse4_http_json_client_core.elf 0 408 2 6
check gs_gse4_http_json_client_core.elf 0 401 2 7
check gs_gse4_http_json_client_core.elf 0 500 2 99
check gs_gse4_http_json_client_core.elf 0 52 3 0 5
check gs_gse4_http_json_client_core.elf 0 352 3 64 16
check gs_gse4_http_json_client_core.elf 0 -1 3 65 5
check gs_gse4_http_json_client_core.elf 0 -1 3 0 4
check gs_gse4_http_json_client_core.elf 0 336 4 0 5
check gs_gse4_http_json_client_core.elf 0 -1 4 0 4
check gs_gse4_http_json_client_core.elf 0 216 5 1 1 1 1 1
check gs_gse4_http_json_client_core.elf 0 264 6 1 1 1 1 1 10
check gs_gse4_http_json_client_core.elf 0 1 7 0
check gs_gse4_http_json_client_core.elf 0 1 7 65536
check gs_gse4_http_json_client_core.elf 0 0 7 65537
check gs_gse4_http_json_client_core.elf 0 -1 99

# gs_gse4_unix_sock_client_core.elf (bindings/gse4/gse4_unix_sock_client.mjs)
check gs_gse4_unix_sock_client_core.elf 0 5402 0
check gs_gse4_unix_sock_client_core.elf 0 107 1
check gs_gse4_unix_sock_client_core.elf 0 131072 2
check gs_gse4_unix_sock_client_core.elf 0 4 3
check gs_gse4_unix_sock_client_core.elf 0 4096 4
check gs_gse4_unix_sock_client_core.elf 0 1 5 1
check gs_gse4_unix_sock_client_core.elf 0 107 5 107
check gs_gse4_unix_sock_client_core.elf 0 -1 5 0
check gs_gse4_unix_sock_client_core.elf 0 -1 5 108
check gs_gse4_unix_sock_client_core.elf 0 56 6 0 5
check gs_gse4_unix_sock_client_core.elf 0 356 6 64 16
check gs_gse4_unix_sock_client_core.elf 0 -1 6 65 5
check gs_gse4_unix_sock_client_core.elf 0 1 7 16 20
check gs_gse4_unix_sock_client_core.elf 0 0 7 15 19
check gs_gse4_unix_sock_client_core.elf 0 0 7 18 22
check gs_gse4_unix_sock_client_core.elf 0 0 7 16 21
check gs_gse4_unix_sock_client_core.elf 0 -1 99

# gs_native_http_date_core.elf (test/fixtures/native-http-date.mjs)
check gs_native_http_date_core.elf 0 5403 0
check gs_native_http_date_core.elf 0 20 1
check gs_native_http_date_core.elf 0 25 2
check gs_native_http_date_core.elf 0 7 3
check gs_native_http_date_core.elf 0 0 4 0 60000
check gs_native_http_date_core.elf 0 1000 4 1 60000
check gs_native_http_date_core.elf 0 42000 4 42 60000
check gs_native_http_date_core.elf 0 60000 4 99 60000
check gs_native_http_date_core.elf 0 1 4 1 1
check gs_native_http_date_core.elf 0 0 4 1 0
check gs_native_http_date_core.elf 0 2147483000 4 2147483 2147483647
check gs_native_http_date_core.elf 0 2147483647 4 2147484 2147483647
check gs_native_http_date_core.elf 0 2076 5 76 2026
check gs_native_http_date_core.elf 0 1976 5 76 2025
check gs_native_http_date_core.elf 0 2000 5 0 2049
check gs_native_http_date_core.elf 0 2099 5 99 2050
check gs_native_http_date_core.elf 0 1 6 29 2 2024
check gs_native_http_date_core.elf 0 0 6 29 2 2025
check gs_native_http_date_core.elf 0 0 6 31 2 1994
check gs_native_http_date_core.elf 0 1 6 30 4 2026
check gs_native_http_date_core.elf 0 0 6 31 4 2026
check gs_native_http_date_core.elf 0 0 6 31 12 1899
check gs_native_http_date_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_gse4_http_json_client_core.elf 2 -1
check_neg gs_gse4_unix_sock_client_core.elf 5 -1
check_neg gs_native_http_date_core.elf 4 -1 60000

echo "GS_LC_B54_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
