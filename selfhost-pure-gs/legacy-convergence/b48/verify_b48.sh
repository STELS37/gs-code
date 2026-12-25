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

# gs_visual_observation_core.elf
check gs_visual_observation_core.elf 0 4801 0
check gs_visual_observation_core.elf 0 0 1 0
check gs_visual_observation_core.elf 0 0 1 31
check gs_visual_observation_core.elf 0 64 1 32
check gs_visual_observation_core.elf 0 64 1 95
check gs_visual_observation_core.elf 0 128 1 96
check gs_visual_observation_core.elf 0 0 2 10 20 0 100
check gs_visual_observation_core.elf 0 0 2 9 20 10 100
check gs_visual_observation_core.elf 0 1 2 8 20 10 100
check gs_visual_observation_core.elf 0 1 2 90 12 0 100
check gs_visual_observation_core.elf 0 0 3 10 10 50 50 0 0 100 100
check gs_visual_observation_core.elf 0 1 3 8 10 50 50 10 0 100 100
check gs_visual_observation_core.elf 0 1 3 60 10 50 50 0 0 100 100
check gs_visual_observation_core.elf 0 1 4 10 20 100 100 1
check gs_visual_observation_core.elf 0 0 4 10 20 100 100 0
check gs_visual_observation_core.elf 0 0 4 100 20 100 100 1
check gs_visual_observation_core.elf 0 96 5 12 8
check gs_visual_observation_core.elf 0 0 5 0 8
check gs_visual_observation_core.elf 0 -1 99

# gs_json_runtime_core.elf
check gs_json_runtime_core.elf 0 4802 0
check gs_json_runtime_core.elf 0 0 1 0
check gs_json_runtime_core.elf 0 1 1 1
check gs_json_runtime_core.elf 0 1 1 4
check gs_json_runtime_core.elf 0 2 1 5
check gs_json_runtime_core.elf 0 0 2 0
check gs_json_runtime_core.elf 0 8 2 5
check gs_json_runtime_core.elf 0 8 2 8
check gs_json_runtime_core.elf 0 204 3 100 10
check gs_json_runtime_core.elf 0 0 4 65536 65536
check gs_json_runtime_core.elf 0 1 4 65536 65537
check gs_json_runtime_core.elf 0 2 4 65536 196608
check gs_json_runtime_core.elf 0 1 5 1
check gs_json_runtime_core.elf 0 1 5 8
check gs_json_runtime_core.elf 0 0 5 0
check gs_json_runtime_core.elf 0 0 5 9
check gs_json_runtime_core.elf 0 -1 99

# gs_http_frontend_core.elf
check gs_http_frontend_core.elf 0 4803 0
check gs_http_frontend_core.elf 0 1 1 7 7 0
check gs_http_frontend_core.elf 0 0 1 7 8 0
check gs_http_frontend_core.elf 0 0 1 7 7 1
check gs_http_frontend_core.elf 0 1 2 0
check gs_http_frontend_core.elf 0 1 2 5000
check gs_http_frontend_core.elf 0 0 2 5001
check gs_http_frontend_core.elf 0 0 3 0 0 0
check gs_http_frontend_core.elf 0 1 3 0 1 1
check gs_http_frontend_core.elf 0 2 3 0 1 0
check gs_http_frontend_core.elf 0 3 3 1 0 0
check gs_http_frontend_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3)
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

check_neg gs_visual_observation_core.elf 1 -31
check_neg gs_visual_observation_core.elf 5 -5 8
check_neg gs_http_frontend_core.elf 2 -1

echo "GS_LC_B48_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
