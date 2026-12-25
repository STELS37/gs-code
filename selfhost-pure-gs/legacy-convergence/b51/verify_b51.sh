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

# gs_http1_build_core.elf (integration/native-http1/build.mjs)
check gs_http1_build_core.elf 0 5101 0
check gs_http1_build_core.elf 0 1 1 100
check gs_http1_build_core.elf 0 1 1 200
check gs_http1_build_core.elf 0 1 1 599
check gs_http1_build_core.elf 0 0 1 99
check gs_http1_build_core.elf 0 0 1 600
check gs_http1_build_core.elf 0 1 2 0
check gs_http1_build_core.elf 0 1 2 4294967295
check_neg gs_http1_build_core.elf 2 4294967296
check gs_http1_build_core.elf 0 9 3
check gs_http1_build_core.elf 0 5 4
check gs_http1_build_core.elf 0 1 5 0 0 0
check gs_http1_build_core.elf 0 0 5 1 0 0
check gs_http1_build_core.elf 0 0 5 0 1 0
check gs_http1_build_core.elf 0 0 5 0 0 1
check gs_http1_build_core.elf 0 1 6 1 1 0 16
check gs_http1_build_core.elf 0 0 6 0 1 0 16
check gs_http1_build_core.elf 0 -1 99

# gs_keyed_core.elf (integration/native-app/keyed.mjs)
check gs_keyed_core.elf 0 5102 0
check gs_keyed_core.elf 0 6 1
check gs_keyed_core.elf 0 5 2
check gs_keyed_core.elf 0 1 3 0
check gs_keyed_core.elf 0 0 3 2
check gs_keyed_core.elf 0 1 4 42 42 1 2
check gs_keyed_core.elf 0 0 4 42 43 1 2
check gs_keyed_core.elf 0 0 4 42 42 3 2
check gs_keyed_core.elf 0 1 5 200 4 5
check gs_keyed_core.elf 0 0 5 500 4 5
check gs_keyed_core.elf 0 0 5 200 4 4
check gs_keyed_core.elf 0 1 6 0 0 1
check gs_keyed_core.elf 0 0 6 0 1 1
check gs_keyed_core.elf 0 0 6 0 0 0
check gs_keyed_core.elf 0 -1 99

# gs_desktop_core.elf (integration/native-app/desktop.mjs)
check gs_desktop_core.elf 0 5103 0
check gs_desktop_core.elf 0 8 1
check gs_desktop_core.elf 0 3 2 0
check gs_desktop_core.elf 0 9 2 1
check gs_desktop_core.elf 0 7 2 2
check gs_desktop_core.elf 0 4 2 3
check gs_desktop_core.elf 0 3 2 4
check gs_desktop_core.elf 0 3 2 5
check gs_desktop_core.elf 0 3 2 6
check gs_desktop_core.elf 0 3 2 7
check gs_desktop_core.elf 0 -1 2 8
check gs_desktop_core.elf 0 1 3 3 3 3
check gs_desktop_core.elf 0 0 3 3 2 3
check gs_desktop_core.elf 0 1 4 120000 80000 117000 83000
check gs_desktop_core.elf 0 1 4 120000 80000 117500 82500
check gs_desktop_core.elf 0 0 4 120000 80000 117000 82000
check gs_desktop_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_http1_build_core.elf 1 -1
check_neg gs_keyed_core.elf 3 -1
check_neg gs_desktop_core.elf 2 -1

echo "GS_LC_B51_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
