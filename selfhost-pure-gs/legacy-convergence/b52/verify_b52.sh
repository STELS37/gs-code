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

# gs_visual_knowledge_core.elf (integration/native-app/visual-knowledge.mjs)
check gs_visual_knowledge_core.elf 0 5201 0
check gs_visual_knowledge_core.elf 0 1 1 200 300
check gs_visual_knowledge_core.elf 0 0 1 200 200
check gs_visual_knowledge_core.elf 0 0 1 0 0
check gs_visual_knowledge_core.elf 0 1 2 0 400 412 1012 1012 12
check gs_visual_knowledge_core.elf 0 0 2 0 400 410 1012 1012 12
check gs_visual_knowledge_core.elf 0 150 3 100 50
check gs_visual_knowledge_core.elf 0 70 4 100 30
check gs_visual_knowledge_core.elf 0 -1 4 100 101
check gs_visual_knowledge_core.elf 0 1 5 400 400 100
check gs_visual_knowledge_core.elf 0 0 5 399 400 100
check gs_visual_knowledge_core.elf 0 -1 99

# gs_viewport_core.elf (integration/native-app/viewport.mjs)
check gs_viewport_core.elf 0 5202 0
check gs_viewport_core.elf 0 100000 1
check gs_viewport_core.elf 0 480 2
check gs_viewport_core.elf 0 220 3
check gs_viewport_core.elf 0 1 4 0 0
check gs_viewport_core.elf 0 1 4 0 2048
check gs_viewport_core.elf 0 0 4 0 2049
check gs_viewport_core.elf 0 0 4 1 100
check gs_viewport_core.elf 0 1 5 10 20
check gs_viewport_core.elf 0 0 5 25 20
check gs_viewport_core.elf 0 0 5 10 100
check gs_viewport_core.elf 0 12 6 100 112
check gs_viewport_core.elf 0 0 6 112 100
check gs_viewport_core.elf 0 -1 99

# gs_visual_revision_core.elf (integration/native-app/visual-revision.mjs)
check gs_visual_revision_core.elf 0 5203 0
check gs_visual_revision_core.elf 0 1 1
check gs_visual_revision_core.elf 0 4 2
check gs_visual_revision_core.elf 0 6 3
check gs_visual_revision_core.elf 0 3 4
check gs_visual_revision_core.elf 0 1 5 1 4 6
check gs_visual_revision_core.elf 0 0 5 0 4 6
check gs_visual_revision_core.elf 0 1 6 3 0
check gs_visual_revision_core.elf 0 1 6 2 1
check gs_visual_revision_core.elf 0 0 6 0 0
check gs_visual_revision_core.elf 0 0 6 2 2
check gs_visual_revision_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_visual_knowledge_core.elf 3 -1 10
check_neg gs_viewport_core.elf 6 -1 10
check_neg gs_visual_revision_core.elf 6 -1 0

echo "GS_LC_B52_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
