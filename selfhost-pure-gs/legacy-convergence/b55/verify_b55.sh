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

# gs_native_path_core.elf (src/native-path.mjs)
check gs_native_path_core.elf 0 5501 0
check gs_native_path_core.elf 0 2 1
check gs_native_path_core.elf 0 2 2 0
check gs_native_path_core.elf 0 2 2 1
check gs_native_path_core.elf 0 6 2 2
check gs_native_path_core.elf 0 0 2 3
check gs_native_path_core.elf 0 -1 2 4
check gs_native_path_core.elf 0 0 3 0
check gs_native_path_core.elf 0 0 3 1
check gs_native_path_core.elf 0 1 3 2
check gs_native_path_core.elf 0 3 3 7
check gs_native_path_core.elf 0 0 4 0
check gs_native_path_core.elf 0 1 4 1
check gs_native_path_core.elf 0 0 4 2
check gs_native_path_core.elf 0 1 4 7
check gs_native_path_core.elf 0 1 5 0 0
check gs_native_path_core.elf 0 -1 5 1 0
check gs_native_path_core.elf 0 2 5 1 1
check gs_native_path_core.elf 0 2 5 2 2
check gs_native_path_core.elf 0 -1 5 0 1
check gs_native_path_core.elf 0 0 5 2 3
check gs_native_path_core.elf 0 -1 5 1 3
check gs_native_path_core.elf 0 -1 99

# gs_native_affine_core.elf (src/native-affine.mjs)
check gs_native_affine_core.elf 0 5502 0
check gs_native_affine_core.elf 0 1024 1
check gs_native_affine_core.elf 0 1048576 2
check gs_native_affine_core.elf 0 6 3
check gs_native_affine_core.elf 0 3 4 5 2
check gs_native_affine_core.elf 0 2 4 4 2
check gs_native_affine_core.elf 0 2 4 7 4
check gs_native_affine_core.elf 0 -1 4 5 0
check gs_native_affine_core.elf 0 50 5 0 0 100 100 50
check gs_native_affine_core.elf 0 25 5 0 0 100 100 25
check gs_native_affine_core.elf 0 100 5 0 0 100 100 100
check gs_native_affine_core.elf 0 -1 5 10 0 10 100 10
check gs_native_affine_core.elf 0 -1 99

# gs_raster_png_decode_helper_core.elf (test/helpers/raster-png-decode-elf.mjs)
check gs_raster_png_decode_helper_core.elf 0 5503 0
check gs_raster_png_decode_helper_core.elf 0 65536 1
check gs_raster_png_decode_helper_core.elf 0 4294967296 2
check gs_raster_png_decode_helper_core.elf 0 1 3 8
check gs_raster_png_decode_helper_core.elf 0 1 3 16
check gs_raster_png_decode_helper_core.elf 0 0 3 24
check gs_raster_png_decode_helper_core.elf 0 1 4 65536
check gs_raster_png_decode_helper_core.elf 0 0 4 65535
check gs_raster_png_decode_helper_core.elf 0 1 4 2147483647
check_neg gs_raster_png_decode_helper_core.elf 4 4294967296
check_neg gs_raster_png_decode_helper_core.elf 4 4294967297
check gs_raster_png_decode_helper_core.elf 0 4096 5 32 32 8
check gs_raster_png_decode_helper_core.elf 0 8192 5 32 32 16
check gs_raster_png_decode_helper_core.elf 0 -1 5 32 32 24
check gs_raster_png_decode_helper_core.elf 0 1 6 128 128 8 65536
check gs_raster_png_decode_helper_core.elf 0 0 6 128 128 16 65536
check gs_raster_png_decode_helper_core.elf 0 1 6 128 128 16 131072
check gs_raster_png_decode_helper_core.elf 0 0 6 128 128 8 65535
check gs_raster_png_decode_helper_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_native_path_core.elf 2 -1
check_neg gs_native_affine_core.elf 4 -5 2
check_neg gs_raster_png_decode_helper_core.elf 5 -1 32 8

echo "GS_LC_B55_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
