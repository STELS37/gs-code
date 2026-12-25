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

# gs_http_verify_core.elf (integration/http/verify.mjs)
check gs_http_verify_core.elf 0 5301 0
check gs_http_verify_core.elf 0 2 1
check gs_http_verify_core.elf 0 70 2
check gs_http_verify_core.elf 0 1 3 1 0
check gs_http_verify_core.elf 0 0 3 1 1
check gs_http_verify_core.elf 0 0 3 0 0
check gs_http_verify_core.elf 0 0 4 0 0
check gs_http_verify_core.elf 0 1 4 1 0
check gs_http_verify_core.elf 0 1 4 0 1
check gs_http_verify_core.elf 0 1 5 70 70
check gs_http_verify_core.elf 0 0 5 69 70
check gs_http_verify_core.elf 0 0 5 70 71
check gs_http_verify_core.elf 0 -1 99

# gs_browser_core.elf (integration/native-app/browser.mjs)
check gs_browser_core.elf 0 5302 0
check gs_browser_core.elf 0 125 1 100 25
check gs_browser_core.elf 0 0 1 0 0
check gs_browser_core.elf 0 250 2 100 25
check gs_browser_core.elf 0 100 3 100 0
check gs_browser_core.elf 0 0 3 100 1
check gs_browser_core.elf 0 3 4
check gs_browser_core.elf 0 1 5 1 3 3 1
check gs_browser_core.elf 0 0 5 0 3 3 1
check gs_browser_core.elf 0 0 5 1 2 3 1
check gs_browser_core.elf 0 0 5 1 3 3 0
check gs_browser_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_http_verify_core.elf 5 -1 70
check_neg gs_browser_core.elf 1 -1 25
check_neg gs_browser_core.elf 3 -1 0

echo "GS_LC_B53_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
