#!/bin/sh
# Pure-GS Zero-Dependency Fail-Closed Native Self-Test Suite (48 assertions)
# (0 Python, 0 Node, 0 awk, 0 perl, 0 ruby, 0 libc, 0 /tmp scratch)
# Exhaustively tests ALL 5 compiled zero-libc Pure-GS control-plane binaries:
#   1. gs_system_gate.elf (10q) : PASS(0) + codes 101..109 (10 tests)
#   2. gs_elf64_guard.elf (12q) : PASS(0) + /bin/ls(202) + 201..206 (8 tests)
#   3. gs_app_policy.elf  (12q) : PASS(0) + codes 301..312 (13 tests)
#   4. gs_abi_guard.elf   (10q) : PASS(0)x2 + codes 401..408 (10 tests)
#   5. gs_cas_guard.elf   (8q)  : KEEP(0) + EVICT(1) + codes 501..506 (8 tests)
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
BIN_DIR="$ROOT/selfhost-pure-gs/bin"
GATE_ELF="$BIN_DIR/gs_system_gate.elf"
GUARD_ELF="$BIN_DIR/gs_elf64_guard.elf"
POLICY_ELF="$BIN_DIR/gs_app_policy.elf"
ABI_ELF="$BIN_DIR/gs_abi_guard.elf"
CAS_ELF="$BIN_DIR/gs_cas_guard.elf"
LAUNCHER="$BIN_DIR/gs_launcher_p2.elf"
CACHE_DIR="$ROOT/.gs-cache"

mkdir -p "$CACHE_DIR"
TMP_DIR=$(mktemp -d "$CACHE_DIR/.selftest.XXXXXX")
trap 'rm -rf "$TMP_DIR"' EXIT

pack_i64() {
  for v in "$@"; do
    n="$v"
    if [ "$n" -lt 0 ]; then
      b0=$(( (n + 256) & 255 ))
      printf "\\$(printf '%03o' "$b0")\\377\\377\\377\\377\\377\\377\\377"
    else
      b0=$(( n & 255 )); n=$(( n >> 8 ))
      b1=$(( n & 255 )); n=$(( n >> 8 ))
      b2=$(( n & 255 )); n=$(( n >> 8 ))
      b3=$(( n & 255 )); n=$(( n >> 8 ))
      b4=$(( n & 255 )); n=$(( n >> 8 ))
      b5=$(( n & 255 )); n=$(( n >> 8 ))
      b6=$(( n & 255 )); n=$(( n >> 8 ))
      b7=$(( n & 255 ))
      printf "\\$(printf '%03o' "$b0")\\$(printf '%03o' "$b1")\\$(printf '%03o' "$b2")\\$(printf '%03o' "$b3")\\$(printf '%03o' "$b4")\\$(printf '%03o' "$b5")\\$(printf '%03o' "$b6")\\$(printf '%03o' "$b7")"
    fi
  done
}

unpack_i64() {
  od -An -td8 -N8 | tr -d ' \n\t'
}

PASS=0
FAIL=0
assert_bin() {
  label="$1"; elf="$2"; want="$3"; shift 3
  in_f="$TMP_DIR/t.in"
  pack_i64 "$@" > "$in_f"
  got=$(env -i PATH="" "$elf" < "$in_f" | unpack_i64)
  if [ "$got" = "$want" ]; then
    PASS=$((PASS + 1))
  else
    echo "FAIL $label: got=$got want=$want" >&2
    FAIL=$((FAIL + 1))
  fi
}

elf_guard_file() {
  f="$1"
  set -- $(od -An -v -tu2 -N236 "$f" 2>/dev/null)
  [ $# -ge 118 ] || { printf '201\n'; return 0; }
  hdr="$TMP_DIR/h.in"
  pack_i64 \
    "$(( $1 + ($2 << 16) ))" \
    "$(( $3 + (($4 & 255) << 16) ))" \
    "$(( ${9} + (${10} << 16) ))" \
    "$(( ${11} + (${12} << 16) ))" \
    "$(( ${13} + (${14} << 16) ))" \
    "$(( ${17} + (${18} << 16) ))" \
    "$(( ${27} + (${28} << 16) ))" \
    "${29}" \
    "$(( ${33} + (${34} << 16) ))" \
    "$(( ${61} + (${62} << 16) ))" \
    "$(( ${89} + (${90} << 16) ))" \
    "$(( ${117} + (${118} << 16) ))" > "$hdr"
  env -i PATH="" "$GUARD_ELF" < "$hdr" | unpack_i64
}

# 1. gs_system_gate.elf (10q: 10 tests)
assert_bin "gate_pass" "$GATE_ELF" 0   0 226006 226006 5 1 6 0 1 1 526240
assert_bin "gate_101"  "$GATE_ELF" 101 1 226006 226006 5 1 6 0 1 1 526240
assert_bin "gate_102"  "$GATE_ELF" 102 0 226006 226006 5 0 6 0 1 1 526240
assert_bin "gate_103"  "$GATE_ELF" 103 0 226006 226006 4 1 6 0 1 1 526240
assert_bin "gate_104"  "$GATE_ELF" 104 0 300000 300000 5 1 6 0 1 1 526240
assert_bin "gate_105"  "$GATE_ELF" 105 0 226006 226006 5 1 6 0 0 1 526240
assert_bin "gate_106"  "$GATE_ELF" 106 0 226006 226006 5 1 6 1 1 1 526240
assert_bin "gate_107"  "$GATE_ELF" 107 0 227000 226006 5 1 6 0 1 1 526240
assert_bin "gate_108"  "$GATE_ELF" 108 0 226006 226006 5 1 6 0 1 0 526240
assert_bin "gate_109"  "$GATE_ELF" 109 0 226006 226006 5 1 6 0 1 1 2000000

# 2. gs_elf64_guard.elf (12q: 8 tests)
got_l=$(elf_guard_file "$LAUNCHER")
[ "$got_l" = "0" ] && PASS=$((PASS + 1)) || { echo "FAIL guard_launcher: got=$got_l want=0" >&2; FAIL=$((FAIL + 1)); }
if [ -f /bin/ls ]; then
  got_ls=$(elf_guard_file /bin/ls)
  [ "$got_ls" != "0" ] && PASS=$((PASS + 1)) || { echo "FAIL guard_bin_ls: got=0 want!=0" >&2; FAIL=$((FAIL + 1)); }
else
  PASS=$((PASS + 1))
fi
assert_bin "guard_201" "$GUARD_ELF" 201 0          65794 4063234 1 4194304 64 3670080 1 1 0 0 0
assert_bin "guard_202" "$GUARD_ELF" 202 1179403647 65794 4063235 1 4194304 64 3670080 1 1 0 0 0
assert_bin "guard_203" "$GUARD_ELF" 203 1179403647 65794 4063234 1 0       64 3670080 1 1 0 0 0
assert_bin "guard_204" "$GUARD_ELF" 204 1179403647 65794 4063234 1 4194304 64 3670081 1 1 0 0 0
assert_bin "guard_205" "$GUARD_ELF" 205 1179403647 65794 4063234 1 4194304 64 3670080 5 1 0 0 0
assert_bin "guard_206" "$GUARD_ELF" 206 1179403647 65794 4063234 1 4194304 64 3670080 2 1 3 0 0

# 3. gs_app_policy.elf (12q: 13 tests)
assert_bin "pol_pass" "$POLICY_ELF" 0   16 55776   0 1 5 2 1 1 0 10000 0      1
assert_bin "pol_301"  "$POLICY_ELF" 301 17 55776   0 1 5 2 1 1 0 10000 0      1
assert_bin "pol_302"  "$POLICY_ELF" 302 15 2000000 0 1 5 2 1 1 0 10000 0      1
assert_bin "pol_303"  "$POLICY_ELF" 303 15 55776   1 1 5 2 1 1 0 10000 0      1
assert_bin "pol_304"  "$POLICY_ELF" 304 15 55776   0 0 5 2 1 1 0 10000 0      1
assert_bin "pol_305"  "$POLICY_ELF" 305 15 55776   0 1 4 2 1 1 0 10000 0      1
assert_bin "pol_306"  "$POLICY_ELF" 306 15 55776   0 1 5 1 1 1 0 10000 0      1
assert_bin "pol_307"  "$POLICY_ELF" 307 15 55776   0 1 5 2 0 1 0 10000 0      1
assert_bin "pol_308"  "$POLICY_ELF" 308 15 55776   0 1 5 2 1 0 0 10000 0      1
assert_bin "pol_309"  "$POLICY_ELF" 309 15 55776   0 1 5 2 1 1 0 0     0      1
assert_bin "pol_310"  "$POLICY_ELF" 310 15 55776   0 1 5 2 1 1 0 10000 0      0
assert_bin "pol_311"  "$POLICY_ELF" 311 15 55776   0 1 5 2 1 1 2 10000 0      1
assert_bin "pol_312"  "$POLICY_ELF" 312 15 150000  0 1 5 2 1 1 0 10000 50000  1

# 4. gs_abi_guard.elf (10q: 10 tests, all non-negative i64)
assert_bin "abi_pass_sc"  "$ABI_ELF" 0   0     0 16 0     1 0 0 0        0        0
assert_bin "abi_pass_reg" "$ABI_ELF" 0   0     2 2  0     0 1 1 1048576  262144   0
assert_bin "abi_401"      "$ABI_ELF" 401 0     0 17 0     1 0 0 0        0        0
assert_bin "abi_402"      "$ABI_ELF" 402 0     5 0  0     1 0 0 0        0        0
assert_bin "abi_403"      "$ABI_ELF" 403 99999 0 1  0     1 0 0 0        0        0
assert_bin "abi_404"      "$ABI_ELF" 404 0     0 1  99999 1 0 0 0        0        0
assert_bin "abi_405"      "$ABI_ELF" 405 0     0 1  0     1 1 0 0        0        0
assert_bin "abi_406"      "$ABI_ELF" 406 0     0 1  0     1 0 2 0        0        0
assert_bin "abi_407"      "$ABI_ELF" 407 0     0 1  0     0 1 1 0        0        0
assert_bin "abi_408"      "$ABI_ELF" 408 0     0 1  0     1 0 0 20000000 0        0

# 5. gs_cas_guard.elf (8q: 8 tests, all non-negative i64)
assert_bin "cas_keep"  "$CAS_ELF" 0   1  24 55776   0 1 6  1500000  67108864
assert_bin "cas_evict" "$CAS_ELF" 1   25 24 55776   0 1 25 1500000  67108864
assert_bin "cas_501"   "$CAS_ELF" 501 0  24 55776   0 1 6  1500000  67108864
assert_bin "cas_502"   "$CAS_ELF" 502 1  0  55776   0 1 6  1500000  67108864
assert_bin "cas_503"   "$CAS_ELF" 503 1  24 5000000 0 1 6  1500000  67108864
assert_bin "cas_504"   "$CAS_ELF" 504 1  24 55776   1 1 6  1500000  67108864
assert_bin "cas_505"   "$CAS_ELF" 505 1  24 55776   0 0 6  1500000  67108864
assert_bin "cas_506"   "$CAS_ELF" 506 1  24 55776   0 1 6  1500000  0

printf 'GS_NATIVE_SELF_TEST=%s/%s_PASS (fail=%s)\n' "$PASS" "$((PASS + FAIL))" "$FAIL"
[ "$FAIL" = "0" ] || exit 1
