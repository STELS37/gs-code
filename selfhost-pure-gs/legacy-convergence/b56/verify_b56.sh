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

# gs_selfhost_modules_core.elf (src/selfhost/modules.mjs)
check gs_selfhost_modules_core.elf 0 5601 0
check gs_selfhost_modules_core.elf 0 29 1
check gs_selfhost_modules_core.elf 0 37 2
check gs_selfhost_modules_core.elf 0 2 3
check gs_selfhost_modules_core.elf 0 2 4
check gs_selfhost_modules_core.elf 0 1 5 0
check gs_selfhost_modules_core.elf 0 1 5 28
check gs_selfhost_modules_core.elf 0 0 5 29
check gs_selfhost_modules_core.elf 0 1 6 0
check gs_selfhost_modules_core.elf 0 1 6 36
check gs_selfhost_modules_core.elf 0 0 6 37
check gs_selfhost_modules_core.elf 0 -1 99

# gs_selfhost_describe_core.elf (src/selfhost/describe.mjs)
check gs_selfhost_describe_core.elf 0 5602 0
check gs_selfhost_describe_core.elf 0 10 1
check gs_selfhost_describe_core.elf 0 1 2 1 0
check gs_selfhost_describe_core.elf 0 0 2 0 0
check gs_selfhost_describe_core.elf 0 0 2 1 1
check gs_selfhost_describe_core.elf 0 10 3 10 29
check gs_selfhost_describe_core.elf 0 29 3 50 29
check gs_selfhost_describe_core.elf 0 0 3 0 29
check gs_selfhost_describe_core.elf 0 1 4 29 29
check gs_selfhost_describe_core.elf 0 0 4 28 29
check gs_selfhost_describe_core.elf 0 -1 99

# gs_selfhost_bootstrap_targets_core.elf (src/selfhost/bootstrap-targets.mjs)
check gs_selfhost_bootstrap_targets_core.elf 0 5603 0
check gs_selfhost_bootstrap_targets_core.elf 0 119 1
check gs_selfhost_bootstrap_targets_core.elf 0 1 2 0
check gs_selfhost_bootstrap_targets_core.elf 0 1 2 118
check gs_selfhost_bootstrap_targets_core.elf 0 0 2 119
check gs_selfhost_bootstrap_targets_core.elf 0 1 3 32
check gs_selfhost_bootstrap_targets_core.elf 0 1 3 64
check gs_selfhost_bootstrap_targets_core.elf 0 1 3 128
check gs_selfhost_bootstrap_targets_core.elf 0 1 3 256
check gs_selfhost_bootstrap_targets_core.elf 0 0 3 48
check gs_selfhost_bootstrap_targets_core.elf 0 0 4 1
check gs_selfhost_bootstrap_targets_core.elf 0 1 4 0
check gs_selfhost_bootstrap_targets_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_selfhost_modules_core.elf 5 -1
check_neg gs_selfhost_describe_core.elf 3 -1 29
check_neg gs_selfhost_bootstrap_targets_core.elf 2 -1

echo "GS_LC_B56_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
