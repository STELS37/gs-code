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

# gs_mcp_elf_client_core.elf (test/helpers/mcp-elf-client.mjs)
check gs_mcp_elf_client_core.elf 0 5701 0
check gs_mcp_elf_client_core.elf 0 16 1
check gs_mcp_elf_client_core.elf 0 1 2 1 0 0
check gs_mcp_elf_client_core.elf 0 1 2 0 1 0
check gs_mcp_elf_client_core.elf 0 0 2 1 0 1
check gs_mcp_elf_client_core.elf 0 0 2 0 0 0
check gs_mcp_elf_client_core.elf 0 1 3 1 0
check gs_mcp_elf_client_core.elf 0 0 3 1 1
check gs_mcp_elf_client_core.elf 0 0 3 0 0
check gs_mcp_elf_client_core.elf 0 5000 4 5000 10000
check gs_mcp_elf_client_core.elf 0 10000 4 0 10000
check gs_mcp_elf_client_core.elf 0 30000 4 0 0
check gs_mcp_elf_client_core.elf 0 -1 99

# gs_native_codegen_core.elf (src/native-codegen.mjs)
check gs_native_codegen_core.elf 0 5702 0
check gs_native_codegen_core.elf 0 20000 1
check gs_native_codegen_core.elf 0 6 2
check gs_native_codegen_core.elf 0 14 3
check gs_native_codegen_core.elf 0 1 4 0
check gs_native_codegen_core.elf 0 1 4 1
check gs_native_codegen_core.elf 0 1 4 2
check gs_native_codegen_core.elf 0 3 4 3
check gs_native_codegen_core.elf 0 -1 4 4
check gs_native_codegen_core.elf 0 1 5 20000 20000
check gs_native_codegen_core.elf 0 0 5 20001 20000
check gs_native_codegen_core.elf 0 0 5 100 0
check gs_native_codegen_core.elf 0 -1 99

# gs_typescript_adapter_core.elf (src/adapters/typescript.mjs)
check gs_typescript_adapter_core.elf 0 5703 0
check gs_typescript_adapter_core.elf 0 9 1
check gs_typescript_adapter_core.elf 0 -1 2 1 2
check gs_typescript_adapter_core.elf 0 0 2 5 5
check gs_typescript_adapter_core.elf 0 1 2 9 3
check gs_typescript_adapter_core.elf 0 1 3 0
check gs_typescript_adapter_core.elf 0 1 3 8
check gs_typescript_adapter_core.elf 0 0 3 9
check gs_typescript_adapter_core.elf 0 1 4 10 25
check gs_typescript_adapter_core.elf 0 1 4 10 10
check gs_typescript_adapter_core.elf 0 0 4 25 10
check gs_typescript_adapter_core.elf 0 15 5 10 25
check gs_typescript_adapter_core.elf 0 0 5 10 10
check gs_typescript_adapter_core.elf 0 -1 5 25 10
check gs_typescript_adapter_core.elf 0 -1 99

# Fail-closed negative scalar checks (rc=3 on negative s1)
check_neg gs_mcp_elf_client_core.elf 2 -1 0 0
check_neg gs_native_codegen_core.elf 5 -1 20000
check_neg gs_typescript_adapter_core.elf 5 -1 10

echo "GS_LC_B57_PARITY=$PASS/$((PASS + FAIL)) FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
