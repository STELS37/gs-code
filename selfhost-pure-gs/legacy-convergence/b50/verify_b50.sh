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

# gs_json_build_stream_core.elf (integration/native-json/build-stream.mjs)
check gs_json_build_stream_core.elf 0 5001 0
check gs_json_build_stream_core.elf 0 1 1 0
check gs_json_build_stream_core.elf 0 1 1 64
check gs_json_build_stream_core.elf 0 1 1 1000000
check gs_json_build_stream_core.elf 0 0 1 1000001
check gs_json_build_stream_core.elf 0 26 2 0
check gs_json_build_stream_core.elf 0 666 2 64
check gs_json_build_stream_core.elf 0 10000026 2 1000000
check gs_json_build_stream_core.elf 0 -1 2 1000001
check gs_json_build_stream_core.elf 0 1 3 4096 2147483647
check gs_json_build_stream_core.elf 0 1 3 0 1024
check gs_json_build_stream_core.elf 0 0 3 4097 4096
check gs_json_build_stream_core.elf 0 0 3 10 0
check gs_json_build_stream_core.elf 0 16 4
check gs_json_build_stream_core.elf 0 64 5
check gs_json_build_stream_core.elf 0 -1 99

# gs_visual_review_core.elf (integration/native-app/visual-review.mjs)
check gs_visual_review_core.elf 0 5002 0
check gs_visual_review_core.elf 0 1 1 1280 900 1280 900 1
check gs_visual_review_core.elf 0 1 1 1100 1800 550 900 2
check gs_visual_review_core.elf 0 0 1 1100 1800 550 900 1
check gs_visual_review_core.elf 0 0 1 1280 900 1280 900 0
check gs_visual_review_core.elf 0 3 2 1280
check gs_visual_review_core.elf 0 3 2 1000
check gs_visual_review_core.elf 0 2 2 550
check gs_visual_review_core.elf 0 2 2 500
check gs_visual_review_core.elf 0 1 2 390
check gs_visual_review_core.elf 0 1 2 360
check gs_visual_review_core.elf 0 0 2 280
check gs_visual_review_core.elf 0 1 3 0
check gs_visual_review_core.elf 0 0 3 1
check gs_visual_review_core.elf 0 0 4 0
check gs_visual_review_core.elf 0 1 4 1
check gs_visual_review_core.elf 0 0 5 1 1
check gs_visual_review_core.elf 0 1 5 2 0
check gs_visual_review_core.elf 0 1 6 1 0 1 0
check gs_visual_review_core.elf 0 0 6 0 0 1 0
check gs_visual_review_core.elf 0 0 6 1 1 1 0
check gs_visual_review_core.elf 0 0 6 1 0 0 0
check gs_visual_review_core.elf 0 0 6 1 0 1 2
check gs_visual_review_core.elf 0 -1 99

# gs_chromium_core.elf (integration/native-app/chromium.mjs)
check gs_chromium_core.elf 0 5003 0
check gs_chromium_core.elf 0 0 1 1000 0 12000
check gs_chromium_core.elf 0 1 1 12000 0 12000
check gs_chromium_core.elf 0 1 1 15000 2000 12000
check gs_chromium_core.elf 0 12000 2
check gs_chromium_core.elf 0 10000 3
check gs_chromium_core.elf 0 50 4
check gs_chromium_core.elf 0 0 5 0 1 500
check gs_chromium_core.elf 0 1 5 1 1 0
check gs_chromium_core.elf 0 1 5 1 1 1999
check gs_chromium_core.elf 0 2 5 1 1 2000
check gs_chromium_core.elf 0 2 5 1 0 500
check gs_chromium_core.elf 0 2 5 1 0 3999
check gs_chromium_core.elf 0 3 5 1 0 4000
check gs_chromium_core.elf 0 3 5 1 1 5000
check gs_chromium_core.elf 0 1 6 1
check gs_chromium_core.elf 0 1 6 9222
check gs_chromium_core.elf 0 1 6 65535
check gs_chromium_core.elf 0 0 6 0
check gs_chromium_core.elf 0 0 6 65536
check gs_chromium_core.elf 0 1 7 0
check gs_chromium_core.elf 0 0 7 1000
check gs_chromium_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_json_build_stream_core.elf 1 -1
check_neg gs_visual_review_core.elf 2 -10
check_neg gs_chromium_core.elf 6 -1

echo "GS_LC_B50_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
