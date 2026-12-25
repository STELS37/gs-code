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

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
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

OD_READ_ELF="$BIN_DIR/gs_od_read.elf"

unpack_i64() {
  set -- $("$OD_READ_ELF" i64); printf '%s' "$1"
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
  set -- $(env -i PATH="" "$OD_READ_ELF" u2 "$f" 236 2>/dev/null)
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

# 6. gs_r17_gate_w1.elf (16q: 17 tests, PASS + 601..614)
R17_ELF="$BIN_DIR/gs_r17_gate_w1.elf"
assert_bin "r17_pass_no_p2"   "$R17_ELF" 0   1 1 1 1 1 0 1 7251 0 0 0 0 0 0 0 1
assert_bin "r17_pass_with_p2" "$R17_ELF" 0   1 1 1 1 1 0 1 7251 1 1 1 1 1 1 1 1
assert_bin "r17_601"          "$R17_ELF" 601 0 1 1 1 1 0 1 7251 1 1 1 1 1 1 1 1
assert_bin "r17_602"          "$R17_ELF" 602 1 0 1 1 1 0 1 7251 1 1 1 1 1 1 1 1
assert_bin "r17_603"          "$R17_ELF" 603 1 1 0 1 1 0 1 7251 1 1 1 1 1 1 1 1
assert_bin "r17_604"          "$R17_ELF" 604 1 1 1 0 1 0 1 7251 1 1 1 1 1 1 1 1
assert_bin "r17_605"          "$R17_ELF" 605 1 1 1 1 0 0 1 7251 1 1 1 1 1 1 1 1
assert_bin "r17_606"          "$R17_ELF" 606 1 1 1 1 1 1 1 7251 1 1 1 1 1 1 1 1
assert_bin "r17_607"          "$R17_ELF" 607 1 1 1 1 1 0 0 7251 1 1 1 1 1 1 1 1
assert_bin "r17_607_sz0"      "$R17_ELF" 607 1 1 1 1 1 0 1 0    1 1 1 1 1 1 1 1
assert_bin "r17_608"          "$R17_ELF" 608 1 1 1 1 1 0 1 7251 1 1 1 1 1 1 1 0
assert_bin "r17_609"          "$R17_ELF" 609 1 1 1 1 1 0 1 7251 1 0 1 1 1 1 1 1
assert_bin "r17_610"          "$R17_ELF" 610 1 1 1 1 1 0 1 7251 1 1 0 1 1 1 1 1
assert_bin "r17_611"          "$R17_ELF" 611 1 1 1 1 1 0 1 7251 1 1 1 0 1 1 1 1
assert_bin "r17_612"          "$R17_ELF" 612 1 1 1 1 1 0 1 7251 1 1 1 1 0 1 1 1
assert_bin "r17_613"          "$R17_ELF" 613 1 1 1 1 1 0 1 7251 1 1 1 1 1 0 1 1
assert_bin "r17_614"          "$R17_ELF" 614 1 1 1 1 1 0 1 7251 1 1 1 1 1 1 0 1

# 7. gs_abi_detect_w2.elf (16q: 14 tests, 0/1/15/16/cache + 701..709)
ABI_W2_ELF="$BIN_DIR/gs_abi_detect_w2.elf"
assert_bin "abiw2_sc_0"      "$ABI_W2_ELF" 0   1 1 0  0  0 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_sc_1"      "$ABI_W2_ELF" 1   1 0 0  5  1 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_sc_15"     "$ABI_W2_ELF" 15  1 0 14 90 1 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_sc_16"     "$ABI_W2_ELF" 16  1 0 15 99 1 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_cache_hit" "$ABI_W2_ELF" 12  0 0 0  0  0 0 0 0 1 12 16 0  500 0 0 1
assert_bin "abiw2_701"       "$ABI_W2_ELF" 701 1 0 0  5  1 1 0 0 0 0  16 0  0   0 0 1
assert_bin "abiw2_702"       "$ABI_W2_ELF" 702 1 0 0  5  1 1 0 0 0 0  17 0  500 0 0 1
assert_bin "abiw2_703"       "$ABI_W2_ELF" 703 0 0 0  5  1 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_704"       "$ABI_W2_ELF" 704 1 1 2  5  1 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_705"       "$ABI_W2_ELF" 705 1 0 -1 5  1 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_706"       "$ABI_W2_ELF" 706 1 0 16 99 1 1 0 0 0 0  16 0  500 0 0 1
assert_bin "abiw2_707"       "$ABI_W2_ELF" 707 1 0 0  5  1 1 0 0 1 17 16 0  500 0 0 1
assert_bin "abiw2_708"       "$ABI_W2_ELF" 708 1 0 0  5  1 1 0 1 0 0  16 0  500 0 0 1
assert_bin "abiw2_709"       "$ABI_W2_ELF" 709 1 0 0  5  1 1 0 0 0 0  16 -1 500 0 0 1

# 8. gs_doctor_gate_w2.elf (16q: 11 tests, 0/10/11/12 + 801..807)
DOC_W2_ELF="$BIN_DIR/gs_doctor_gate_w2.elf"
assert_bin "docw2_healthy_0" "$DOC_W2_ELF" 0   0 0 0 0 6 0 225590 0 0 0      0 6 6 1 0 1
assert_bin "docw2_stack_10"  "$DOC_W2_ELF" 10  0 0 0 0 6 0 225590 1 1 224000 0 6 6 1 0 1
assert_bin "docw2_apps_11"   "$DOC_W2_ELF" 11  0 0 0 1 6 0 225590 0 0 0      4 6 6 1 1 1
assert_bin "docw2_both_12"   "$DOC_W2_ELF" 12  0 0 0 0 6 0 225590 1 1 224000 2 6 6 1 0 1
assert_bin "docw2_801"       "$DOC_W2_ELF" 801 1 0 0 0 6 0 225590 0 0 0      0 6 6 1 0 1
assert_bin "docw2_802"       "$DOC_W2_ELF" 802 0 1 0 0 6 0 225590 0 0 0      0 6 6 1 0 1
assert_bin "docw2_803"       "$DOC_W2_ELF" 803 0 0 1 0 6 0 225590 0 0 0      0 6 6 1 0 1
assert_bin "docw2_804"       "$DOC_W2_ELF" 804 0 0 0 0 5 1 225590 0 0 0      0 6 6 1 0 1
assert_bin "docw2_805"       "$DOC_W2_ELF" 805 0 0 0 0 6 0 300000 0 0 0      0 6 6 1 0 1
assert_bin "docw2_806"       "$DOC_W2_ELF" 806 0 0 0 0 6 0 225590 0 0 0      0 6 5 1 0 1
assert_bin "docw2_807"       "$DOC_W2_ELF" 807 0 0 0 0 6 0 225590 0 0 0      0 6 6 0 0 1

# 9. gs_qwen4_recurrent_gate_w3.elf (16q: 9 tests, 0 + 901..908)
REC_W3_ELF="$BIN_DIR/gs_qwen4_recurrent_gate_w3.elf"
assert_bin "recw3_pass" "$REC_W3_ELF" 0   1 1 64 2 4 16 4 3 192 0 1024 0 384 0 0 1
assert_bin "recw3_901"  "$REC_W3_ELF" 901 0 1 64 2 4 16 4 3 192 0 1024 0 384 0 0 1
assert_bin "recw3_902"  "$REC_W3_ELF" 902 1 0 64 2 4 16 4 3 192 0 1024 0 384 0 0 1
assert_bin "recw3_903"  "$REC_W3_ELF" 903 1 1 0  2 4 16 4 3 192 0 1024 0 384 0 0 1
assert_bin "recw3_904"  "$REC_W3_ELF" 904 1 1 64 2 4 16 4 3 192 0 1024 0 384 0 0 0
assert_bin "recw3_905"  "$REC_W3_ELF" 905 1 1 64 2 4 16 4 3 191 0 1024 0 384 0 0 1
assert_bin "recw3_906"  "$REC_W3_ELF" 906 1 1 64 2 4 16 4 3 192 0 1023 0 384 0 0 1
assert_bin "recw3_907"  "$REC_W3_ELF" 907 1 1 64 2 4 16 4 3 192 0 1024 0 383 0 0 1
assert_bin "recw3_908"  "$REC_W3_ELF" 908 1 1 64 2 4 16 4 3 192 1 1024 0 384 0 0 1

# 10. gs_qwen4_wide_gate_w3.elf (16q: 9 tests, 0 + 921..928)
WIDE_W3_ELF="$BIN_DIR/gs_qwen4_wide_gate_w3.elf"
assert_bin "widew3_pass" "$WIDE_W3_ELF" 0   1 5 64 4 8 3 2 1 20 0 0 0 0 0 0 0
assert_bin "widew3_921"  "$WIDE_W3_ELF" 921 0 5 64 4 8 3 2 1 20 0 0 0 0 0 0 0
assert_bin "widew3_922"  "$WIDE_W3_ELF" 922 1 0 64 4 8 3 2 1 20 0 0 0 0 0 0 0
assert_bin "widew3_923"  "$WIDE_W3_ELF" 923 1 5 64 4 8 1 2 1 20 0 0 0 0 0 0 0
assert_bin "widew3_924"  "$WIDE_W3_ELF" 924 1 5 64 4 8 3 2 0 20 0 0 0 0 0 0 0
assert_bin "widew3_925"  "$WIDE_W3_ELF" 925 1 5 64 4 8 3 2 1 19 0 0 0 0 0 0 0
assert_bin "widew3_926"  "$WIDE_W3_ELF" 926 1 5 64 4 8 3 2 1 20 1 0 0 0 0 0 0
assert_bin "widew3_927"  "$WIDE_W3_ELF" 927 1 5 64 4 8 3 2 1 20 0 0 0 0 1 0 0
assert_bin "widew3_928"  "$WIDE_W3_ELF" 928 1 5 64 4 8 3 2 1 20 0 0 0 0 0 0 1

# 11. gs_closure_gate_w3.elf (16q: 9 tests, 0 + 941..948)
CLO_W3_ELF="$BIN_DIR/gs_closure_gate_w3.elf"
assert_bin "clow3_pass" "$CLO_W3_ELF" 0   1 1 5 2 2 16 0  1 32 0 0 1 3904 128 60000 1
assert_bin "clow3_941"  "$CLO_W3_ELF" 941 0 1 5 2 2 16 0  1 32 0 0 1 3904 128 60000 1
assert_bin "clow3_942"  "$CLO_W3_ELF" 942 1 0 5 2 2 16 0  1 32 0 0 1 3904 128 60000 1
assert_bin "clow3_943"  "$CLO_W3_ELF" 943 1 1 0 2 2 16 0  1 32 0 0 1 3904 128 60000 1
assert_bin "clow3_944"  "$CLO_W3_ELF" 944 1 1 5 2 2 17 0  1 32 0 0 1 3904 128 60000 1
assert_bin "clow3_945"  "$CLO_W3_ELF" 945 1 1 5 2 2 16 -1 1 32 0 0 1 3904 128 60000 1
assert_bin "clow3_946"  "$CLO_W3_ELF" 946 1 1 5 2 2 16 0  1 0  0 0 1 3904 128 60000 1
assert_bin "clow3_947"  "$CLO_W3_ELF" 947 1 1 5 2 2 16 0  1 32 1 0 1 3904 128 60000 1
assert_bin "clow3_948"  "$CLO_W3_ELF" 948 1 1 5 2 2 16 0  1 32 0 0 0 3904 128 60000 1

# 12. gs_bootstrap_gate_w5.elf (16q: 9 tests, 0 + 1001..1008)
BOOT_W5_ELF="$BIN_DIR/gs_bootstrap_gate_w5.elf"
assert_bin "bootw5_pass" "$BOOT_W5_ELF" 0    1 1 5 5 1 1 1 1 1 54750 37166 54574 54318 24782 225590 225590
assert_bin "bootw5_1001" "$BOOT_W5_ELF" 1001 0 1 5 5 1 1 1 1 1 54750 37166 54574 54318 24782 225590 225590
assert_bin "bootw5_1002" "$BOOT_W5_ELF" 1002 1 1 4 5 1 1 1 1 1 54750 37166 54574 54318 24782 225590 225590
assert_bin "bootw5_1003" "$BOOT_W5_ELF" 1003 1 1 5 5 1 1 0 1 1 54750 37166 54574 54318 24782 225590 225590
assert_bin "bootw5_1004" "$BOOT_W5_ELF" 1004 1 1 5 5 1 1 1 1 1 0     37166 54574 54318 24782 225590 225590
assert_bin "bootw5_1005" "$BOOT_W5_ELF" 1005 1 1 5 5 1 1 1 1 1 54750 37166 54574 54318 24782 300000 300000
assert_bin "bootw5_1006" "$BOOT_W5_ELF" 1006 1 1 5 5 1 1 1 1 1 54750 37166 54574 54318 24782 225591 225591
assert_bin "bootw5_1007" "$BOOT_W5_ELF" 1007 1 1 5 5 1 1 1 1 1 54750 37166 54574 54318 24782 225590 225000
assert_bin "bootw5_1008" "$BOOT_W5_ELF" 1008 1 0 5 5 1 1 1 1 1 54750 37166 54574 54318 24782 225590 225590

# 13. gs_compile_stage_gate_w5.elf (16q: 9 tests, 0 + 1021..1028)
CMP_W5_ELF="$BIN_DIR/gs_compile_stage_gate_w5.elf"
assert_bin "cmpw5_pass" "$CMP_W5_ELF" 0    1 2231 1 500 1 1200 91001 64 1 1 300 6 0 16 3904 1
assert_bin "cmpw5_1021" "$CMP_W5_ELF" 1021 0 2231 1 500 1 1200 91001 64 1 1 300 6 0 16 3904 1
assert_bin "cmpw5_1022" "$CMP_W5_ELF" 1022 1 2231 0 500 1 1200 91001 64 1 1 300 6 0 16 3904 1
assert_bin "cmpw5_1023" "$CMP_W5_ELF" 1023 1 2231 1 500 1 0    91001 64 1 1 300 6 0 16 3904 1
assert_bin "cmpw5_1024" "$CMP_W5_ELF" 1024 1 2231 1 500 1 1200 91000 64 1 1 300 6 0 16 3904 1
assert_bin "cmpw5_1025" "$CMP_W5_ELF" 1025 1 2231 1 500 1 1200 91001 64 1 0 300 6 0 16 3904 1
assert_bin "cmpw5_1026" "$CMP_W5_ELF" 1026 1 2231 1 500 1 1200 91001 64 1 1 300 8 0 16 3904 1
assert_bin "cmpw5_1027" "$CMP_W5_ELF" 1027 1 2231 1 500 1 1200 91001 64 1 1 300 6 0 17 3904 1
assert_bin "cmpw5_1028" "$CMP_W5_ELF" 1028 1 2231 1 500 1 1200 91001 64 1 1 300 6 0 16 0    1

# 14. gs_run_land_gate_w5.elf (16q: 9 tests, 0 + 1041..1048)
RL_W5_ELF="$BIN_DIR/gs_run_land_gate_w5.elf"
assert_bin "rlw5_pass" "$RL_W5_ELF" 0    1 1 1 1 0 1 225590 225590 1 1 1 1 1 0 1 1
assert_bin "rlw5_1041" "$RL_W5_ELF" 1041 0 1 1 1 0 1 225590 225590 1 1 1 1 1 0 1 1
assert_bin "rlw5_1042" "$RL_W5_ELF" 1042 1 0 1 1 0 1 225590 225590 1 1 1 1 1 0 1 1
assert_bin "rlw5_1043" "$RL_W5_ELF" 1043 1 1 0 1 0 1 225590 225590 1 1 1 1 1 0 1 1
assert_bin "rlw5_1044" "$RL_W5_ELF" 1044 1 1 1 1 1 1 225590 225590 1 1 1 1 1 0 1 1
assert_bin "rlw5_1045" "$RL_W5_ELF" 1045 1 1 1 1 0 1 225590 226000 1 1 1 1 1 0 1 1
assert_bin "rlw5_1046" "$RL_W5_ELF" 1046 1 1 1 1 0 1 225590 225590 0 1 1 1 1 0 1 1
assert_bin "rlw5_1047" "$RL_W5_ELF" 1047 1 1 1 1 0 1 225590 225590 1 1 1 4 0 0 1 1
assert_bin "rlw5_1048" "$RL_W5_ELF" 1048 1 1 1 1 0 1 225590 225590 1 2 1 1 1 0 1 1

# 15. gs_py_ast_gate_w6.elf (16q: 9 tests, 0 + 1061..1068)
PYAST_W6_ELF="$BIN_DIR/gs_py_ast_gate_w6.elf"
assert_bin "pyastw6_pass" "$PYAST_W6_ELF" 0    0 0 1 1 1 1 1 1 0 1 120 120 0 0 1 1
assert_bin "pyastw6_1061" "$PYAST_W6_ELF" 1061 0 1 1 1 1 1 1 1 0 1 120 120 0 0 1 1
assert_bin "pyastw6_1062" "$PYAST_W6_ELF" 1062 0 0 1 1 0 1 1 1 0 1 120 120 0 0 1 1
assert_bin "pyastw6_1063" "$PYAST_W6_ELF" 1063 0 0 1 1 1 0 1 1 0 1 120 120 0 0 1 1
assert_bin "pyastw6_1064" "$PYAST_W6_ELF" 1064 0 0 1 1 1 1 1 1 1 1 120 120 0 0 1 1
assert_bin "pyastw6_1065" "$PYAST_W6_ELF" 1065 0 0 1 1 1 1 1 1 0 1 120 100 0 0 1 1
assert_bin "pyastw6_1066" "$PYAST_W6_ELF" 1066 0 0 1 1 1 1 1 1 0 1 120 120 1 0 1 1
assert_bin "pyastw6_1067" "$PYAST_W6_ELF" 1067 0 0 1 1 1 1 1 1 0 1 120 120 0 0 0 1
assert_bin "pyastw6_1068" "$PYAST_W6_ELF" 1068 0 0 1 1 1 1 1 1 0 1 120 120 0 0 1 0

# 16. gs_py_flow_gate_w6.elf (16q: 9 tests, 0 + 1081..1088)
PYFLOW_W6_ELF="$BIN_DIR/gs_py_flow_gate_w6.elf"
assert_bin "pyfloww6_pass" "$PYFLOW_W6_ELF" 0    1 8 1 1 0 6 0 0 0 2 1 1 3 1 1 1
assert_bin "pyfloww6_1081" "$PYFLOW_W6_ELF" 1081 0 8 1 1 0 6 0 0 0 2 1 1 3 1 1 1
assert_bin "pyfloww6_1082" "$PYFLOW_W6_ELF" 1082 1 8 0 1 0 6 0 0 0 2 1 1 3 1 1 1
assert_bin "pyfloww6_1083" "$PYFLOW_W6_ELF" 1083 1 8 1 1 1 6 0 0 0 2 1 1 3 1 1 1
assert_bin "pyfloww6_1084" "$PYFLOW_W6_ELF" 1084 1 8 1 1 0 6 1 0 0 2 1 1 3 1 1 1
assert_bin "pyfloww6_1085" "$PYFLOW_W6_ELF" 1085 1 8 1 1 0 6 0 1 0 2 1 1 3 1 1 1
assert_bin "pyfloww6_1086" "$PYFLOW_W6_ELF" 1086 1 8 1 1 0 6 0 0 1 2 1 1 3 1 1 1
assert_bin "pyfloww6_1087" "$PYFLOW_W6_ELF" 1087 1 8 1 1 0 6 0 0 0 2 0 1 3 1 1 1
assert_bin "pyfloww6_1088" "$PYFLOW_W6_ELF" 1088 1 8 1 1 0 6 0 0 0 2 1 1 0 1 1 1

# 17. gs_py_http_gate_w6.elf (16q: 9 tests, 0 + 1101..1108)
PYHTTP_W6_ELF="$BIN_DIR/gs_py_http_gate_w6.elf"
assert_bin "pyhttpw6_pass" "$PYHTTP_W6_ELF" 0    1 1 8 1 1 0 0 0 0 0 0 0 0 4 12 1
assert_bin "pyhttpw6_1101" "$PYHTTP_W6_ELF" 1101 0 1 8 1 1 0 0 0 0 0 0 0 0 4 12 1
assert_bin "pyhttpw6_1102" "$PYHTTP_W6_ELF" 1102 1 0 8 1 1 0 0 0 0 0 0 0 0 4 12 1
assert_bin "pyhttpw6_1103" "$PYHTTP_W6_ELF" 1103 1 1 8 2 1 0 0 0 0 0 0 0 0 4 12 1
assert_bin "pyhttpw6_1104" "$PYHTTP_W6_ELF" 1104 1 1 8 1 1 0 0 1 0 0 0 0 0 4 12 1
assert_bin "pyhttpw6_1105" "$PYHTTP_W6_ELF" 1105 1 1 8 1 1 0 0 0 0 1 0 0 0 4 12 1
assert_bin "pyhttpw6_1106" "$PYHTTP_W6_ELF" 1106 1 1 8 1 1 0 0 0 0 0 1 0 0 4 12 1
assert_bin "pyhttpw6_1107" "$PYHTTP_W6_ELF" 1107 1 1 8 1 1 0 0 0 0 0 0 1 0 4 12 1
assert_bin "pyhttpw6_1108" "$PYHTTP_W6_ELF" 1108 1 1 8 1 1 0 0 0 0 0 0 0 0 4 12 0

# 18. gs_py_wallet_gate_w7.elf (16q: 9 tests, 0 + 1121..1128)
PYWAL_W7_ELF="$BIN_DIR/gs_py_wallet_gate_w7.elf"
assert_bin "pywalw7_pass" "$PYWAL_W7_ELF" 0    1 1 100 30 70 70 1 0 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1121" "$PYWAL_W7_ELF" 1121 0 1 100 30 70 70 1 0 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1122" "$PYWAL_W7_ELF" 1122 1 3 100 30 70 70 1 0 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1123" "$PYWAL_W7_ELF" 1123 1 1 -1  30 70 70 1 0 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1124" "$PYWAL_W7_ELF" 1124 1 1 100 101 70 70 1 0 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1125" "$PYWAL_W7_ELF" 1125 1 1 100 30 69 70 1 0 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1126" "$PYWAL_W7_ELF" 1126 1 1 100 30 70 69 1 0 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1127" "$PYWAL_W7_ELF" 1127 1 1 100 30 70 70 1 1 2 2 0 0 1 1 1 1
assert_bin "pywalw7_1128" "$PYWAL_W7_ELF" 1128 1 1 100 30 70 70 1 0 2 1 0 0 1 1 1 1

# 19. gs_http_wallet_gate_w7.elf (16q: 9 tests, 0 + 1141..1148)
HTTPWAL_W7_ELF="$BIN_DIR/gs_http_wallet_gate_w7.elf"
assert_bin "httpwalw7_pass" "$HTTPWAL_W7_ELF" 0    1 8080 64 1 1 100 30 70 70 1 1 1 1 200 1 1
assert_bin "httpwalw7_1141" "$HTTPWAL_W7_ELF" 1141 0 8080 64 1 1 100 30 70 70 1 1 1 1 200 1 1
assert_bin "httpwalw7_1142" "$HTTPWAL_W7_ELF" 1142 1 80   64 1 1 100 30 70 70 1 1 1 1 200 1 1
assert_bin "httpwalw7_1143" "$HTTPWAL_W7_ELF" 1143 1 8080 0  1 1 100 30 70 70 1 1 1 1 200 1 1
assert_bin "httpwalw7_1144" "$HTTPWAL_W7_ELF" 1144 1 8080 64 0 1 100 30 70 70 1 1 1 1 200 1 1
assert_bin "httpwalw7_1145" "$HTTPWAL_W7_ELF" 1145 1 8080 64 1 0 100 30 70 70 1 1 1 1 200 1 1
assert_bin "httpwalw7_1146" "$HTTPWAL_W7_ELF" 1146 1 8080 64 1 1 100 30 70 69 1 1 1 1 200 1 1
assert_bin "httpwalw7_1147" "$HTTPWAL_W7_ELF" 1147 1 8080 64 1 1 100 30 70 70 0 1 1 1 200 1 1
assert_bin "httpwalw7_1148" "$HTTPWAL_W7_ELF" 1148 1 8080 64 1 1 100 30 70 70 1 1 1 1 500 1 1

# 20. gs_integ_desktop_gate_w7.elf (16q: 9 tests, 0 + 1161..1168)
DESK_W7_ELF="$BIN_DIR/gs_integ_desktop_gate_w7.elf"
assert_bin "deskw7_pass" "$DESK_W7_ELF" 0    1 1 4 0 24 120 52 8 1 1 1 1 3 3 0 1
assert_bin "deskw7_1161" "$DESK_W7_ELF" 1161 0 1 4 0 24 120 52 8 1 1 1 1 3 3 0 1
assert_bin "deskw7_1162" "$DESK_W7_ELF" 1162 1 0 4 0 24 120 52 8 1 1 1 1 3 3 0 1
assert_bin "deskw7_1163" "$DESK_W7_ELF" 1163 1 1 3 0 24 120 52 8 1 1 1 1 3 3 0 1
assert_bin "deskw7_1164" "$DESK_W7_ELF" 1164 1 1 4 0 24 121 52 8 1 1 1 1 3 3 0 1
assert_bin "deskw7_1165" "$DESK_W7_ELF" 1165 1 1 4 0 24 120 52 0 1 1 1 1 3 3 0 1
assert_bin "deskw7_1166" "$DESK_W7_ELF" 1166 1 1 4 0 24 120 52 8 1 1 1 0 3 3 0 1
assert_bin "deskw7_1167" "$DESK_W7_ELF" 1167 1 1 4 0 24 120 52 8 1 1 1 1 2 3 0 1
assert_bin "deskw7_1168" "$DESK_W7_ELF" 1168 1 1 4 0 24 120 52 8 1 1 1 1 3 3 1 1

# 21. gs_native_affine_layout_gate_w8.elf (16q: 9 tests, 0 + 1181..1188)
AFLAY_W8_ELF="$BIN_DIR/gs_native_affine_layout_gate_w8.elf"
assert_bin "aflayw8_pass" "$AFLAY_W8_ELF" 0    1024 1048576 1 6 1024 4 120 8 2 0 1 1 3 1 1 1
assert_bin "aflayw8_1181" "$AFLAY_W8_ELF" 1181 512  1048576 1 6 1024 4 120 8 2 0 1 1 3 1 1 1
assert_bin "aflayw8_1182" "$AFLAY_W8_ELF" 1182 1024 1048576 0 6 1024 4 120 8 2 0 1 1 3 1 1 1
assert_bin "aflayw8_1183" "$AFLAY_W8_ELF" 1183 1024 1048576 1 6 0    4 120 8 2 0 1 1 3 1 1 1
assert_bin "aflayw8_1184" "$AFLAY_W8_ELF" 1184 1024 1048576 1 6 1024 0 120 8 2 0 1 1 3 1 1 1
assert_bin "aflayw8_1185" "$AFLAY_W8_ELF" 1185 1024 1048576 1 6 1024 4 120 -1 2 0 1 1 3 1 1 1
assert_bin "aflayw8_1186" "$AFLAY_W8_ELF" 1186 1024 1048576 1 6 1024 4 120 8 5 0 1 1 3 1 1 1
assert_bin "aflayw8_1187" "$AFLAY_W8_ELF" 1187 1024 1048576 1 6 1024 4 120 8 2 1 1 1 3 1 1 1
assert_bin "aflayw8_1188" "$AFLAY_W8_ELF" 1188 1024 1048576 1 6 1024 4 120 8 2 0 0 1 3 1 1 1

# 22. gs_native_motion_vector_gate_w8.elf (16q: 9 tests, 0 + 1201..1208)
MOVEC_W8_ELF="$BIN_DIR/gs_native_motion_vector_gate_w8.elf"
assert_bin "movecw8_pass" "$MOVEC_W8_ELF" 0    1024 300 1 0 0 100 1 4 800 600 120 800 1 1 1 1
assert_bin "movecw8_1201" "$MOVEC_W8_ELF" 1201 512  300 1 0 0 100 1 4 800 600 120 800 1 1 1 1
assert_bin "movecw8_1202" "$MOVEC_W8_ELF" 1202 1024 0   1 0 0 100 1 4 800 600 120 800 1 1 1 1
assert_bin "movecw8_1203" "$MOVEC_W8_ELF" 1203 1024 300 3 0 0 100 1 4 800 600 120 800 1 1 1 1
assert_bin "movecw8_1204" "$MOVEC_W8_ELF" 1204 1024 300 1 -2 0 100 1 4 800 600 120 800 1 1 1 1
assert_bin "movecw8_1205" "$MOVEC_W8_ELF" 1205 1024 300 1 0 0 100 0 4 800 600 120 800 1 1 1 1
assert_bin "movecw8_1206" "$MOVEC_W8_ELF" 1206 1024 300 1 0 0 100 1 4 0   600 120 800 1 1 1 1
assert_bin "movecw8_1207" "$MOVEC_W8_ELF" 1207 1024 300 1 0 0 100 1 4 800 600 801 800 1 1 1 1
assert_bin "movecw8_1208" "$MOVEC_W8_ELF" 1208 1024 300 1 0 0 100 1 4 800 600 120 800 0 1 1 1

# 23. gs_native_visual_desktop_gate_w8.elf (16q: 9 tests, 0 + 1221..1228)
VISD_W8_ELF="$BIN_DIR/gs_native_visual_desktop_gate_w8.elf"
assert_bin "visdw8_pass" "$VISD_W8_ELF" 0    1024 0 0 0 1 1 1 1 1 1 1 2 1 0 1 1
assert_bin "visdw8_1221" "$VISD_W8_ELF" 1221 0    0 0 0 1 1 1 1 1 1 1 2 1 0 1 1
assert_bin "visdw8_1222" "$VISD_W8_ELF" 1222 1024 1 0 0 1 1 1 1 1 1 1 2 1 0 1 1
assert_bin "visdw8_1223" "$VISD_W8_ELF" 1223 1024 0 1 0 1 1 1 1 1 1 1 2 1 0 1 1
assert_bin "visdw8_1224" "$VISD_W8_ELF" 1224 1024 0 0 1 1 1 1 1 1 1 1 2 1 0 1 1
assert_bin "visdw8_1225" "$VISD_W8_ELF" 1225 1024 0 0 0 0 1 1 1 1 1 1 2 1 0 1 1
assert_bin "visdw8_1226" "$VISD_W8_ELF" 1226 1024 0 0 0 1 0 1 1 1 1 1 2 1 0 1 1
assert_bin "visdw8_1227" "$VISD_W8_ELF" 1227 1024 0 0 0 1 1 1 0 1 1 1 2 1 0 1 1
assert_bin "visdw8_1228" "$VISD_W8_ELF" 1228 1024 0 0 0 1 1 1 1 1 1 1 2 1 1 1 1

# 24. gs_tz_mig_gate_w9.elf (16q: 9 tests, 0 + 1241..1248)
TZMIG_W9_ELF="$BIN_DIR/gs_tz_mig_gate_w9.elf"
assert_bin "tzmigw9_pass" "$TZMIG_W9_ELF" 0    1 1 16 1 1 0 1 1 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1241" "$TZMIG_W9_ELF" 1241 0 1 16 1 1 0 1 1 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1242" "$TZMIG_W9_ELF" 1242 1 0 16 1 1 0 1 1 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1243" "$TZMIG_W9_ELF" 1243 1 1 16 0 1 0 1 1 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1244" "$TZMIG_W9_ELF" 1244 1 1 16 1 0 0 1 1 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1245" "$TZMIG_W9_ELF" 1245 1 1 16 1 1 1 1 1 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1246" "$TZMIG_W9_ELF" 1246 1 1 16 1 1 0 0 1 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1247" "$TZMIG_W9_ELF" 1247 1 1 16 1 1 0 1 0 1 1 1 1 1 8 1 1
assert_bin "tzmigw9_1248" "$TZMIG_W9_ELF" 1248 1 1 16 1 1 0 1 1 0 1 1 1 1 8 1 1

# 25. gs_vscode_billing_gate_w9.elf (16q: 9 tests, 0 + 1261..1268)
VSBIL_W9_ELF="$BIN_DIR/gs_vscode_billing_gate_w9.elf"
assert_bin "vsbilw9_pass" "$VSBIL_W9_ELF" 0    1 1 1 1 1 1000 100 2000 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1261" "$VSBIL_W9_ELF" 1261 0 1 1 1 1 1000 100 2000 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1262" "$VSBIL_W9_ELF" 1262 1 1 0 1 1 1000 100 2000 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1263" "$VSBIL_W9_ELF" 1263 1 1 1 1 0 1000 100 2000 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1264" "$VSBIL_W9_ELF" 1264 1 1 1 1 1 100000001 100 2000 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1265" "$VSBIL_W9_ELF" 1265 1 1 1 1 1 1000 10000001 2000 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1266" "$VSBIL_W9_ELF" 1266 1 1 1 1 1 1000 100 10000001 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1267" "$VSBIL_W9_ELF" 1267 1 1 1 1 1 50   100 2000 900 0 1 1 1 1 1 1
assert_bin "vsbilw9_1268" "$VSBIL_W9_ELF" 1268 1 1 1 1 1 1000 100 2000 899 0 1 1 1 1 1 1

# 26. gs_reuse_om_bridge_gate_w9.elf (16q: 9 tests, 0 + 1281..1288)
REOM_W9_ELF="$BIN_DIR/gs_reuse_om_bridge_gate_w9.elf"
assert_bin "reomw9_pass" "$REOM_W9_ELF" 0    1 8 1 1 1 1 1 1 1 1 1 1 1 1 8 16
assert_bin "reomw9_1281" "$REOM_W9_ELF" 1281 0 8 1 1 1 1 1 1 1 1 1 1 1 1 8 16
assert_bin "reomw9_1282" "$REOM_W9_ELF" 1282 1 4 1 1 1 1 1 1 1 1 1 1 1 1 8 16
assert_bin "reomw9_1283" "$REOM_W9_ELF" 1283 1 8 0 1 1 1 1 1 1 1 1 1 1 1 8 16
assert_bin "reomw9_1284" "$REOM_W9_ELF" 1284 1 8 1 0 1 1 1 1 1 1 1 1 1 1 8 16
assert_bin "reomw9_1285" "$REOM_W9_ELF" 1285 1 8 1 1 1 0 1 1 1 1 1 1 1 1 8 16
assert_bin "reomw9_1286" "$REOM_W9_ELF" 1286 1 8 1 1 1 1 0 1 1 1 1 1 1 1 8 16
assert_bin "reomw9_1287" "$REOM_W9_ELF" 1287 1 8 1 1 1 1 1 1 0 1 1 1 1 1 8 16
assert_bin "reomw9_1288" "$REOM_W9_ELF" 1288 1 8 1 1 1 1 1 1 1 1 1 0 1 1 8 16

# 27. gs_cli_dispatch_w10.elf (16q: 9 tests, 0 + 1301..1308)
CLID_W10_ELF="$BIN_DIR/gs_cli_dispatch_w10.elf"
assert_bin "clidw10_pass" "$CLID_W10_ELF" 0    3 0 0 8 0 28 0 0 0 28 253 1 0 1 1 1
assert_bin "clidw10_1301" "$CLID_W10_ELF" 1301 9 0 0 8 0 28 0 0 0 28 253 1 0 1 1 1
assert_bin "clidw10_1302" "$CLID_W10_ELF" 1302 3 1 0 8 0 28 0 0 0 28 253 1 0 1 1 1
assert_bin "clidw10_1303" "$CLID_W10_ELF" 1303 3 0 0 8 0 28 0 1 0 28 253 1 0 1 1 1
assert_bin "clidw10_1304" "$CLID_W10_ELF" 1304 3 0 0 8 0 28 1 0 0 28 253 1 0 1 1 1
assert_bin "clidw10_1305" "$CLID_W10_ELF" 1305 3 0 0 8 0 28 0 0 0 28 253 1 1 1 1 1
assert_bin "clidw10_1306" "$CLID_W10_ELF" 1306 1 0 0 1 0 4  0 0 0 28 253 1 0 1 1 1
assert_bin "clidw10_1307" "$CLID_W10_ELF" 1307 1 0 0 0 1 4  0 0 0 28 253 1 0 1 1 1
assert_bin "clidw10_1308" "$CLID_W10_ELF" 1308 3 0 0 8 0 28 0 0 0 27 253 1 0 1 1 1

# 28. gs_posix_hygiene_w11.elf (16q: 9 tests, 0 + 1321..1328)
PXHY_W11_ELF="$BIN_DIR/gs_posix_hygiene_w11.elf"
assert_bin "pxhyw11_pass" "$PXHY_W11_ELF" 0    8 0 0 0 0 0 0 0 0 0 0 8 0 29 262 1
assert_bin "pxhyw11_1321" "$PXHY_W11_ELF" 1321 7 0 0 0 0 0 0 0 0 0 0 8 0 29 262 1
assert_bin "pxhyw11_1322" "$PXHY_W11_ELF" 1322 8 1 0 0 0 0 0 0 0 0 0 8 0 29 262 1
assert_bin "pxhyw11_1323" "$PXHY_W11_ELF" 1323 8 0 1 0 0 0 0 0 0 0 0 8 0 29 262 1
assert_bin "pxhyw11_1324" "$PXHY_W11_ELF" 1324 8 0 0 0 0 0 1 0 0 0 0 8 0 29 262 1
assert_bin "pxhyw11_1325" "$PXHY_W11_ELF" 1325 8 0 0 0 0 0 0 0 1 0 0 8 0 29 262 1
assert_bin "pxhyw11_1326" "$PXHY_W11_ELF" 1326 8 0 0 0 0 0 0 0 0 1 0 8 0 29 262 1
assert_bin "pxhyw11_1327" "$PXHY_W11_ELF" 1327 8 0 0 0 0 0 0 0 0 0 0 7 0 29 262 1
assert_bin "pxhyw11_1328" "$PXHY_W11_ELF" 1328 8 0 0 0 0 0 0 0 0 0 0 8 0 28 262 1

# 29. gs_coreutils_elim_w12.elf (16q: 9 tests, 0 + 1341..1348)
CUEL_W12_ELF="$BIN_DIR/gs_coreutils_elim_w12.elf"
assert_bin "cuelw12_pass" "$CUEL_W12_ELF" 0    3 2 41 36 0 0 0 0 0 0 0 30 271 0 0 1
assert_bin "cuelw12_1341" "$CUEL_W12_ELF" 1341 2 2 41 36 0 0 0 0 0 0 0 30 271 0 0 1
assert_bin "cuelw12_1342" "$CUEL_W12_ELF" 1342 3 1 41 36 0 0 0 0 0 0 0 30 271 0 0 1
assert_bin "cuelw12_1343" "$CUEL_W12_ELF" 1343 3 2 41 42 0 0 0 0 0 0 0 30 271 0 0 1
assert_bin "cuelw12_1344" "$CUEL_W12_ELF" 1344 3 2 41 36 1 0 0 0 0 0 0 30 271 0 0 1
assert_bin "cuelw12_1345" "$CUEL_W12_ELF" 1345 3 2 41 36 0 0 1 0 0 0 0 30 271 0 0 1
assert_bin "cuelw12_1346" "$CUEL_W12_ELF" 1346 3 2 41 36 0 0 0 0 1 0 0 30 271 0 0 1
assert_bin "cuelw12_1347" "$CUEL_W12_ELF" 1347 3 2 41 36 0 0 0 0 0 0 0 29 271 0 0 1
assert_bin "cuelw12_1348" "$CUEL_W12_ELF" 1348 3 2 41 36 0 0 0 0 0 0 0 30 271 1 0 1

# 30. gs_coreutils_elim_w13.elf (16q: 9 tests, 0 + 1361..1368)
CUEL_W13_ELF="$BIN_DIR/gs_coreutils_elim_w13.elf"
assert_bin "cuelw13_pass" "$CUEL_W13_ELF" 0    0 3 2 0 8 0 0 0 0 0 0 0 31 280 0 1
assert_bin "cuelw13_1361" "$CUEL_W13_ELF" 1361 1 3 2 0 8 0 0 0 0 0 0 0 31 280 0 1
assert_bin "cuelw13_1362" "$CUEL_W13_ELF" 1362 0 2 2 0 8 0 0 0 0 0 0 0 31 280 0 1
assert_bin "cuelw13_1363" "$CUEL_W13_ELF" 1363 0 3 1 0 8 0 0 0 0 0 0 0 31 280 0 1
assert_bin "cuelw13_1364" "$CUEL_W13_ELF" 1364 0 3 2 0 7 0 0 0 0 0 0 0 31 280 0 1
assert_bin "cuelw13_1365" "$CUEL_W13_ELF" 1365 0 3 2 0 8 1 0 0 0 0 0 0 31 280 0 1
assert_bin "cuelw13_1366" "$CUEL_W13_ELF" 1366 0 3 2 0 8 0 0 1 0 0 0 0 31 280 0 1
assert_bin "cuelw13_1367" "$CUEL_W13_ELF" 1367 0 3 2 0 8 0 0 0 0 1 0 0 31 280 0 1
assert_bin "cuelw13_1368" "$CUEL_W13_ELF" 1368 0 3 2 0 8 0 0 0 0 0 0 0 30 280 0 1

# 31. gs_coreutils_elim_w14.elf (16q: 9 tests, 0 + 1381..1388)
CUEL_W14_ELF="$BIN_DIR/gs_coreutils_elim_w14.elf"
assert_bin "cuelw14_pass" "$CUEL_W14_ELF" 0    0 0 2 1 2 8 0 0 0 0 0 0 0 32 289 1
assert_bin "cuelw14_1381" "$CUEL_W14_ELF" 1381 1 0 2 1 2 8 0 0 0 0 0 0 0 32 289 1
assert_bin "cuelw14_1382" "$CUEL_W14_ELF" 1382 0 0 1 1 2 8 0 0 0 0 0 0 0 32 289 1
assert_bin "cuelw14_1383" "$CUEL_W14_ELF" 1383 0 0 2 1 1 8 0 0 0 0 0 0 0 32 289 1
assert_bin "cuelw14_1384" "$CUEL_W14_ELF" 1384 0 0 2 1 2 7 0 0 0 0 0 0 0 32 289 1
assert_bin "cuelw14_1385" "$CUEL_W14_ELF" 1385 0 0 2 1 2 8 1 0 0 0 0 0 0 32 289 1
assert_bin "cuelw14_1386" "$CUEL_W14_ELF" 1386 0 0 2 1 2 8 0 0 1 0 0 0 0 32 289 1
assert_bin "cuelw14_1387" "$CUEL_W14_ELF" 1387 0 0 2 1 2 8 0 0 0 0 1 0 0 32 289 1
assert_bin "cuelw14_1388" "$CUEL_W14_ELF" 1388 0 0 2 1 2 8 0 0 0 0 0 0 0 31 289 1

# 32. gs_coreutils_elim_w15.elf (16q: 9 tests, 0 + 1401..1408)
CUEL_W15_ELF="$BIN_DIR/gs_coreutils_elim_w15.elf"
assert_bin "cuelw15_pass" "$CUEL_W15_ELF" 0    0 0 0 0 0 2 8 0 0 0 0 0 0 0 33 298
assert_bin "cuelw15_1401" "$CUEL_W15_ELF" 1401 1 0 0 0 0 2 8 0 0 0 0 0 0 0 33 298
assert_bin "cuelw15_1402" "$CUEL_W15_ELF" 1402 0 0 1 0 0 2 8 0 0 0 0 0 0 0 33 298
assert_bin "cuelw15_1403" "$CUEL_W15_ELF" 1403 0 0 0 0 0 1 8 0 0 0 0 0 0 0 33 298
assert_bin "cuelw15_1404" "$CUEL_W15_ELF" 1404 0 0 0 0 0 2 7 0 0 0 0 0 0 0 33 298
assert_bin "cuelw15_1405" "$CUEL_W15_ELF" 1405 0 0 0 0 0 2 8 1 0 0 0 0 0 0 33 298
assert_bin "cuelw15_1406" "$CUEL_W15_ELF" 1406 0 0 0 0 0 2 8 0 0 1 0 0 0 0 33 298
assert_bin "cuelw15_1407" "$CUEL_W15_ELF" 1407 0 0 0 0 0 2 8 0 0 0 0 1 0 0 33 298
assert_bin "cuelw15_1408" "$CUEL_W15_ELF" 1408 0 0 0 0 0 2 8 0 0 0 0 0 0 0 32 298

# 33. gs_coreutils_elim_w16.elf (16q: 9 tests, 0 + 1421..1428)
CUEL_W16_ELF="$BIN_DIR/gs_coreutils_elim_w16.elf"
assert_bin "cuelw16_pass" "$CUEL_W16_ELF" 0    0 0 0 0 1 4 8 0 0 0 0 0 0 0 34 307
assert_bin "cuelw16_1421" "$CUEL_W16_ELF" 1421 1 0 0 0 1 4 8 0 0 0 0 0 0 0 34 307
assert_bin "cuelw16_1422" "$CUEL_W16_ELF" 1422 0 0 1 0 1 4 8 0 0 0 0 0 0 0 34 307
assert_bin "cuelw16_1423" "$CUEL_W16_ELF" 1423 0 0 0 0 1 3 8 0 0 0 0 0 0 0 34 307
assert_bin "cuelw16_1424" "$CUEL_W16_ELF" 1424 0 0 0 0 1 4 7 0 0 0 0 0 0 0 34 307
assert_bin "cuelw16_1425" "$CUEL_W16_ELF" 1425 0 0 0 0 1 4 8 1 0 0 0 0 0 0 34 307
assert_bin "cuelw16_1426" "$CUEL_W16_ELF" 1426 0 0 0 0 1 4 8 0 0 1 0 0 0 0 34 307
assert_bin "cuelw16_1427" "$CUEL_W16_ELF" 1427 0 0 0 0 1 4 8 0 0 0 0 1 0 0 34 307
assert_bin "cuelw16_1428" "$CUEL_W16_ELF" 1428 0 0 0 0 1 4 8 0 0 0 0 0 0 0 33 307

# 34. gs_coreutils_elim_w17.elf (16q: 9 tests, 0 + 1441..1448)
CUEL_W17_ELF="$BIN_DIR/gs_coreutils_elim_w17.elf"
assert_bin "cuelw17_pass" "$CUEL_W17_ELF" 0    0 0 0 0 2 1 8 0 0 0 0 0 0 0 35 316
assert_bin "cuelw17_1441" "$CUEL_W17_ELF" 1441 1 0 0 0 2 1 8 0 0 0 0 0 0 0 35 316
assert_bin "cuelw17_1442" "$CUEL_W17_ELF" 1442 0 0 1 0 2 1 8 0 0 0 0 0 0 0 35 316
assert_bin "cuelw17_1443" "$CUEL_W17_ELF" 1443 0 0 0 0 1 1 8 0 0 0 0 0 0 0 35 316
assert_bin "cuelw17_1444" "$CUEL_W17_ELF" 1444 0 0 0 0 2 1 7 0 0 0 0 0 0 0 35 316
assert_bin "cuelw17_1445" "$CUEL_W17_ELF" 1445 0 0 0 0 2 1 8 1 0 0 0 0 0 0 35 316
assert_bin "cuelw17_1446" "$CUEL_W17_ELF" 1446 0 0 0 0 2 1 8 0 0 1 0 0 0 0 35 316
assert_bin "cuelw17_1447" "$CUEL_W17_ELF" 1447 0 0 0 0 2 1 8 0 0 0 0 1 0 0 35 316
assert_bin "cuelw17_1448" "$CUEL_W17_ELF" 1448 0 0 0 0 2 1 8 0 0 0 0 0 0 0 34 316

# 35. gs_coreutils_elim_w18.elf (16q: 9 tests, 0 + 1461..1468)
CUEL_W18_ELF="$BIN_DIR/gs_coreutils_elim_w18.elf"
assert_bin "cuelw18_pass" "$CUEL_W18_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 36 325
assert_bin "cuelw18_1461" "$CUEL_W18_ELF" 1461 1 0 0 0 0 0 8 0 0 0 0 0 0 0 36 325
assert_bin "cuelw18_1462" "$CUEL_W18_ELF" 1462 0 0 1 0 0 0 8 0 0 0 0 0 0 0 36 325
assert_bin "cuelw18_1463" "$CUEL_W18_ELF" 1463 0 0 0 0 1 0 8 0 0 0 0 0 0 0 36 325
assert_bin "cuelw18_1464" "$CUEL_W18_ELF" 1464 0 0 0 0 0 0 7 0 0 0 0 0 0 0 36 325
assert_bin "cuelw18_1465" "$CUEL_W18_ELF" 1465 0 0 0 0 0 0 8 1 0 0 0 0 0 0 36 325
assert_bin "cuelw18_1466" "$CUEL_W18_ELF" 1466 0 0 0 0 0 0 8 0 0 1 0 0 0 0 36 325
assert_bin "cuelw18_1467" "$CUEL_W18_ELF" 1467 0 0 0 0 0 0 8 0 0 0 0 1 0 0 36 325
assert_bin "cuelw18_1468" "$CUEL_W18_ELF" 1468 0 0 0 0 0 0 8 0 0 0 0 0 0 0 35 325

# 36. gs_coreutils_elim_w19.elf (16q: 9 tests, 0 + 1481..1488)
CUEL_W19_ELF="$BIN_DIR/gs_coreutils_elim_w19.elf"
assert_bin "cuelw19_pass" "$CUEL_W19_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 37 334
assert_bin "cuelw19_1481" "$CUEL_W19_ELF" 1481 1 0 0 0 0 0 8 0 0 0 0 0 0 0 37 334
assert_bin "cuelw19_1482" "$CUEL_W19_ELF" 1482 0 0 1 0 0 0 8 0 0 0 0 0 0 0 37 334
assert_bin "cuelw19_1483" "$CUEL_W19_ELF" 1483 0 0 0 0 1 0 8 0 0 0 0 0 0 0 37 334
assert_bin "cuelw19_1484" "$CUEL_W19_ELF" 1484 0 0 0 0 0 0 7 0 0 0 0 0 0 0 37 334
assert_bin "cuelw19_1485" "$CUEL_W19_ELF" 1485 0 0 0 0 0 0 8 1 0 0 0 0 0 0 37 334
assert_bin "cuelw19_1486" "$CUEL_W19_ELF" 1486 0 0 0 0 0 0 8 0 0 1 0 0 0 0 37 334
assert_bin "cuelw19_1487" "$CUEL_W19_ELF" 1487 0 0 0 0 0 0 8 0 0 0 0 1 0 0 37 334
assert_bin "cuelw19_1488" "$CUEL_W19_ELF" 1488 0 0 0 0 0 0 8 0 0 0 0 0 0 0 36 334

# 37. gs_coreutils_elim_w20.elf (16q: 9 tests, 0 + 1501..1508)
CUEL_W20_ELF="$BIN_DIR/gs_coreutils_elim_w20.elf"
assert_bin "cuelw20_pass" "$CUEL_W20_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 38 343
assert_bin "cuelw20_1501" "$CUEL_W20_ELF" 1501 1 0 0 0 0 0 8 0 0 0 0 0 0 0 38 343
assert_bin "cuelw20_1502" "$CUEL_W20_ELF" 1502 0 1 0 0 0 0 8 0 0 0 0 0 0 0 38 343
assert_bin "cuelw20_1503" "$CUEL_W20_ELF" 1503 0 0 0 1 0 0 8 0 0 0 0 0 0 0 38 343
assert_bin "cuelw20_1504" "$CUEL_W20_ELF" 1504 0 0 0 0 0 0 7 0 0 0 0 0 0 0 38 343
assert_bin "cuelw20_1505" "$CUEL_W20_ELF" 1505 0 0 0 0 0 0 8 1 0 0 0 0 0 0 38 343
assert_bin "cuelw20_1506" "$CUEL_W20_ELF" 1506 0 0 0 0 0 0 8 0 0 1 0 0 0 0 38 343
assert_bin "cuelw20_1507" "$CUEL_W20_ELF" 1507 0 0 0 0 0 0 8 0 0 0 0 1 0 0 38 343
assert_bin "cuelw20_1508" "$CUEL_W20_ELF" 1508 0 0 0 0 0 0 8 0 0 0 0 0 0 0 37 343

# 38. gs_coreutils_elim_w21.elf (16q: 9 tests, 0 + 1521..1528)
CUEL_W21_ELF="$BIN_DIR/gs_coreutils_elim_w21.elf"
assert_bin "cuelw21_pass" "$CUEL_W21_ELF" 0    0 0 0 0 0 6 8 0 0 0 0 0 0 0 39 352
assert_bin "cuelw21_1521" "$CUEL_W21_ELF" 1521 1 0 0 0 0 6 8 0 0 0 0 0 0 0 39 352
assert_bin "cuelw21_1522" "$CUEL_W21_ELF" 1522 0 0 1 0 0 6 8 0 0 0 0 0 0 0 39 352
assert_bin "cuelw21_1523" "$CUEL_W21_ELF" 1523 0 0 0 0 1 6 8 0 0 0 0 0 0 0 39 352
assert_bin "cuelw21_1524" "$CUEL_W21_ELF" 1524 0 0 0 0 0 6 7 0 0 0 0 0 0 0 39 352
assert_bin "cuelw21_1525" "$CUEL_W21_ELF" 1525 0 0 0 0 0 6 8 1 0 0 0 0 0 0 39 352
assert_bin "cuelw21_1526" "$CUEL_W21_ELF" 1526 0 0 0 0 0 6 8 0 0 1 0 0 0 0 39 352
assert_bin "cuelw21_1527" "$CUEL_W21_ELF" 1527 0 0 0 0 0 6 8 0 0 0 0 1 0 0 39 352
assert_bin "cuelw21_1528" "$CUEL_W21_ELF" 1528 0 0 0 0 0 6 8 0 0 0 0 0 0 0 38 352

# 39. gs_coreutils_elim_w22.elf (16q: 9 tests, 0 + 1541..1548)
CUEL_W22_ELF="$BIN_DIR/gs_coreutils_elim_w22.elf"
assert_bin "cuelw22_pass" "$CUEL_W22_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 40 361
assert_bin "cuelw22_1541" "$CUEL_W22_ELF" 1541 1 0 0 0 0 0 8 0 0 0 0 0 0 0 40 361
assert_bin "cuelw22_1542" "$CUEL_W22_ELF" 1542 0 1 0 0 0 0 8 0 0 0 0 0 0 0 40 361
assert_bin "cuelw22_1543" "$CUEL_W22_ELF" 1543 0 0 1 0 0 0 8 0 0 0 0 0 0 0 40 361
assert_bin "cuelw22_1544" "$CUEL_W22_ELF" 1544 0 0 0 0 0 0 7 0 0 0 0 0 0 0 40 361
assert_bin "cuelw22_1545" "$CUEL_W22_ELF" 1545 0 0 0 0 0 0 8 1 0 0 0 0 0 0 40 361
assert_bin "cuelw22_1546" "$CUEL_W22_ELF" 1546 0 0 0 0 0 0 8 0 0 1 0 0 0 0 40 361
assert_bin "cuelw22_1547" "$CUEL_W22_ELF" 1547 0 0 0 0 0 0 8 0 0 0 0 1 0 0 40 361
assert_bin "cuelw22_1548" "$CUEL_W22_ELF" 1548 0 0 0 0 0 0 8 0 0 0 0 0 0 0 39 361

# 40. gs_coreutils_elim_w23.elf (16q: 9 tests, 0 + 1561..1568)
CUEL_W23_ELF="$BIN_DIR/gs_coreutils_elim_w23.elf"
assert_bin "cuelw23_pass" "$CUEL_W23_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 41 370
assert_bin "cuelw23_1561" "$CUEL_W23_ELF" 1561 1 0 0 0 0 0 8 0 0 0 0 0 0 0 41 370
assert_bin "cuelw23_1562" "$CUEL_W23_ELF" 1562 0 1 0 0 0 0 8 0 0 0 0 0 0 0 41 370
assert_bin "cuelw23_1563" "$CUEL_W23_ELF" 1563 0 0 1 0 0 0 8 0 0 0 0 0 0 0 41 370
assert_bin "cuelw23_1564" "$CUEL_W23_ELF" 1564 0 0 0 0 1 0 8 0 0 0 0 0 0 0 41 370
assert_bin "cuelw23_1565" "$CUEL_W23_ELF" 1565 0 0 0 0 0 0 7 0 0 0 0 0 0 0 41 370
assert_bin "cuelw23_1566" "$CUEL_W23_ELF" 1566 0 0 0 0 0 0 8 0 0 1 0 0 0 0 41 370
assert_bin "cuelw23_1567" "$CUEL_W23_ELF" 1567 0 0 0 0 0 0 8 0 0 0 0 1 0 0 41 370
assert_bin "cuelw23_1568" "$CUEL_W23_ELF" 1568 0 0 0 0 0 0 8 0 0 0 0 0 0 0 40 370

# 41. gs_coreutils_elim_w24.elf (16q: 9 tests, 0 + 1581..1588)
CUEL_W24_ELF="$BIN_DIR/gs_coreutils_elim_w24.elf"
assert_bin "cuelw24_pass" "$CUEL_W24_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 42 379
assert_bin "cuelw24_1581" "$CUEL_W24_ELF" 1581 1 0 0 0 0 0 8 0 0 0 0 0 0 0 42 379
assert_bin "cuelw24_1582" "$CUEL_W24_ELF" 1582 0 1 0 0 0 0 8 0 0 0 0 0 0 0 42 379
assert_bin "cuelw24_1583" "$CUEL_W24_ELF" 1583 0 0 1 0 0 0 8 0 0 0 0 0 0 0 42 379
assert_bin "cuelw24_1584" "$CUEL_W24_ELF" 1584 0 0 0 0 1 0 8 0 0 0 0 0 0 0 42 379
assert_bin "cuelw24_1585" "$CUEL_W24_ELF" 1585 0 0 0 0 0 0 7 0 0 0 0 0 0 0 42 379
assert_bin "cuelw24_1586" "$CUEL_W24_ELF" 1586 0 0 0 0 0 0 8 0 0 1 0 0 0 0 42 379
assert_bin "cuelw24_1587" "$CUEL_W24_ELF" 1587 0 0 0 0 0 0 8 0 0 0 0 1 0 0 42 379
assert_bin "cuelw24_1588" "$CUEL_W24_ELF" 1588 0 0 0 0 0 0 8 0 0 0 0 0 0 0 41 379

# 42. gs_coreutils_elim_w25.elf (16q: 9 tests, 0 + 1601..1608)
CUEL_W25_ELF="$BIN_DIR/gs_coreutils_elim_w25.elf"
assert_bin "cuelw25_pass" "$CUEL_W25_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 43 388
assert_bin "cuelw25_1601" "$CUEL_W25_ELF" 1601 1 0 0 0 0 0 8 0 0 0 0 0 0 0 43 388
assert_bin "cuelw25_1602" "$CUEL_W25_ELF" 1602 0 1 0 0 0 0 8 0 0 0 0 0 0 0 43 388
assert_bin "cuelw25_1603" "$CUEL_W25_ELF" 1603 0 0 0 1 0 0 8 0 0 0 0 0 0 0 43 388
assert_bin "cuelw25_1604" "$CUEL_W25_ELF" 1604 0 0 0 0 0 1 8 0 0 0 0 0 0 0 43 388
assert_bin "cuelw25_1605" "$CUEL_W25_ELF" 1605 0 0 0 0 0 0 7 0 0 0 0 0 0 0 43 388
assert_bin "cuelw25_1606" "$CUEL_W25_ELF" 1606 0 0 0 0 0 0 8 0 0 1 0 0 0 0 43 388
assert_bin "cuelw25_1607" "$CUEL_W25_ELF" 1607 0 0 0 0 0 0 8 0 0 0 0 1 0 0 43 388
assert_bin "cuelw25_1608" "$CUEL_W25_ELF" 1608 0 0 0 0 0 0 8 0 0 0 0 0 0 0 42 388

# 43. gs_coreutils_elim_w26.elf (16q: 9 tests, 0 + 1621..1628)
CUEL_W26_ELF="$BIN_DIR/gs_coreutils_elim_w26.elf"
assert_bin "cuelw26_pass" "$CUEL_W26_ELF" 0    0 0 0 0 0 0 8 0 0 0 0 0 0 0 44 397
assert_bin "cuelw26_1621" "$CUEL_W26_ELF" 1621 1 0 0 0 0 0 8 0 0 0 0 0 0 0 44 397
assert_bin "cuelw26_1622" "$CUEL_W26_ELF" 1622 0 1 0 0 0 0 8 0 0 0 0 0 0 0 44 397
assert_bin "cuelw26_1623" "$CUEL_W26_ELF" 1623 0 0 1 0 0 0 8 0 0 0 0 0 0 0 44 397
assert_bin "cuelw26_1624" "$CUEL_W26_ELF" 1624 0 0 0 0 1 0 8 0 0 0 0 0 0 0 44 397
assert_bin "cuelw26_1625" "$CUEL_W26_ELF" 1625 0 0 0 0 0 0 7 0 0 0 0 0 0 0 44 397
assert_bin "cuelw26_1626" "$CUEL_W26_ELF" 1626 0 0 0 0 0 0 8 0 0 1 0 0 0 0 44 397
assert_bin "cuelw26_1627" "$CUEL_W26_ELF" 1627 0 0 0 0 0 0 8 0 0 0 0 1 0 0 44 397
assert_bin "cuelw26_1628" "$CUEL_W26_ELF" 1628 0 0 0 0 0 0 8 0 0 0 0 0 0 0 43 397

# 44. gs_coreutils_elim_w27.elf (16q: 9 tests, 0 + 1641..1648)
CUEL_W27_ELF="$BIN_DIR/gs_coreutils_elim_w27.elf"
assert_bin "cuelw27_pass" "$CUEL_W27_ELF" 0    0 2 0 2 13 8 0 0 0 0 0 0 0 45 406 0
assert_bin "cuelw27_1641" "$CUEL_W27_ELF" 1641 1 2 0 2 13 8 0 0 0 0 0 0 0 45 406 0
assert_bin "cuelw27_1642" "$CUEL_W27_ELF" 1642 0 3 0 2 13 8 0 0 0 0 0 0 0 45 406 0
assert_bin "cuelw27_1643" "$CUEL_W27_ELF" 1643 0 2 1 2 13 8 0 0 0 0 0 0 0 45 406 0
assert_bin "cuelw27_1644" "$CUEL_W27_ELF" 1644 0 2 0 2 13 7 0 0 0 0 0 0 0 45 406 0
assert_bin "cuelw27_1645" "$CUEL_W27_ELF" 1645 0 2 0 2 13 8 1 0 0 0 0 0 0 45 406 0
assert_bin "cuelw27_1646" "$CUEL_W27_ELF" 1646 0 2 0 2 13 8 0 0 1 0 0 0 0 45 406 0
assert_bin "cuelw27_1647" "$CUEL_W27_ELF" 1647 0 2 0 2 13 8 0 0 0 0 1 0 0 45 406 0
assert_bin "cuelw27_1648" "$CUEL_W27_ELF" 1648 0 2 0 2 13 8 0 0 0 0 0 0 0 44 406 0

# 45. gs_coreutils_elim_w28.elf (16q: 9 tests, 0 + 1661..1668)
CUEL_W28_ELF="$BIN_DIR/gs_coreutils_elim_w28.elf"
assert_bin "cuelw28_pass" "$CUEL_W28_ELF" 0    0 0 2 13 8 0 0 0 0 0 0 0 46 415 0 0
assert_bin "cuelw28_1661" "$CUEL_W28_ELF" 1661 1 0 2 13 8 0 0 0 0 0 0 0 46 415 0 0
assert_bin "cuelw28_1662" "$CUEL_W28_ELF" 1662 0 1 2 13 8 0 0 0 0 0 0 0 46 415 0 0
assert_bin "cuelw28_1663" "$CUEL_W28_ELF" 1663 0 0 2 13 7 0 0 0 0 0 0 0 46 415 0 0
assert_bin "cuelw28_1664" "$CUEL_W28_ELF" 1664 0 0 2 13 8 1 0 0 0 0 0 0 46 415 0 0
assert_bin "cuelw28_1665" "$CUEL_W28_ELF" 1665 0 0 2 13 8 0 0 1 0 0 0 0 46 415 0 0
assert_bin "cuelw28_1666" "$CUEL_W28_ELF" 1666 0 0 2 13 8 0 0 0 0 1 0 0 46 415 0 0
assert_bin "cuelw28_1667" "$CUEL_W28_ELF" 1667 0 0 2 13 8 0 0 0 0 0 0 0 45 415 0 0
assert_bin "cuelw28_1668" "$CUEL_W28_ELF" 1668 0 0 2 13 8 0 0 0 0 0 0 0 46 414 0 0

# 46. gs_coreutils_elim_w29.elf (16q: 9 tests, 0 + 1681..1688)
CUEL_W29_ELF="$BIN_DIR/gs_coreutils_elim_w29.elf"
assert_bin "cuelw29_pass" "$CUEL_W29_ELF" 0    0 0 0 8 0 0 0 0 0 0 0 47 424 0 0 0
assert_bin "cuelw29_1681" "$CUEL_W29_ELF" 1681 1 0 0 8 0 0 0 0 0 0 0 47 424 0 0 0
assert_bin "cuelw29_1682" "$CUEL_W29_ELF" 1682 0 1 0 8 0 0 0 0 0 0 0 47 424 0 0 0
assert_bin "cuelw29_1683" "$CUEL_W29_ELF" 1683 0 0 1 8 0 0 0 0 0 0 0 47 424 0 0 0
assert_bin "cuelw29_1684" "$CUEL_W29_ELF" 1684 0 0 0 7 0 0 0 0 0 0 0 47 424 0 0 0
assert_bin "cuelw29_1685" "$CUEL_W29_ELF" 1685 0 0 0 8 1 0 0 0 0 0 0 47 424 0 0 0
assert_bin "cuelw29_1686" "$CUEL_W29_ELF" 1686 0 0 0 8 0 0 1 0 0 0 0 47 424 0 0 0
assert_bin "cuelw29_1687" "$CUEL_W29_ELF" 1687 0 0 0 8 0 0 0 0 1 0 0 47 424 0 0 0
assert_bin "cuelw29_1688" "$CUEL_W29_ELF" 1688 0 0 0 8 0 0 0 0 0 0 0 46 424 0 0 0

# 47. gs_coreutils_elim_w30.elf (16q: 9 tests, 0 + 1701..1708)
CUEL_W30_ELF="$BIN_DIR/gs_coreutils_elim_w30.elf"
assert_bin "cuelw30_pass" "$CUEL_W30_ELF" 0    0 0 4 8 0 0 0 0 0 0 0 48 433 0 0 0
assert_bin "cuelw30_1701" "$CUEL_W30_ELF" 1701 1 0 4 8 0 0 0 0 0 0 0 48 433 0 0 0
assert_bin "cuelw30_1702" "$CUEL_W30_ELF" 1702 0 1 4 8 0 0 0 0 0 0 0 48 433 0 0 0
assert_bin "cuelw30_1703" "$CUEL_W30_ELF" 1703 0 0 5 8 0 0 0 0 0 0 0 48 433 0 0 0
assert_bin "cuelw30_1704" "$CUEL_W30_ELF" 1704 0 0 4 7 0 0 0 0 0 0 0 48 433 0 0 0
assert_bin "cuelw30_1705" "$CUEL_W30_ELF" 1705 0 0 4 8 1 0 0 0 0 0 0 48 433 0 0 0
assert_bin "cuelw30_1706" "$CUEL_W30_ELF" 1706 0 0 4 8 0 0 1 0 0 0 0 48 433 0 0 0
assert_bin "cuelw30_1707" "$CUEL_W30_ELF" 1707 0 0 4 8 0 0 0 0 1 0 0 48 433 0 0 0
assert_bin "cuelw30_1708" "$CUEL_W30_ELF" 1708 0 0 4 8 0 0 0 0 0 0 0 47 433 0 0 0

# 48. gs_coreutils_elim_w31.elf (16q: 9 tests, 0 + 1721..1728)
CUEL_W31_ELF="$BIN_DIR/gs_coreutils_elim_w31.elf"
assert_bin "cuelw31_pass" "$CUEL_W31_ELF" 0    0 0 0 8 0 0 0 0 0 0 0 49 442 0 0 0
assert_bin "cuelw31_1721" "$CUEL_W31_ELF" 1721 1 0 0 8 0 0 0 0 0 0 0 49 442 0 0 0
assert_bin "cuelw31_1722" "$CUEL_W31_ELF" 1722 0 1 0 8 0 0 0 0 0 0 0 49 442 0 0 0
assert_bin "cuelw31_1723" "$CUEL_W31_ELF" 1723 0 0 1 8 0 0 0 0 0 0 0 49 442 0 0 0
assert_bin "cuelw31_1724" "$CUEL_W31_ELF" 1724 0 0 0 7 0 0 0 0 0 0 0 49 442 0 0 0
assert_bin "cuelw31_1725" "$CUEL_W31_ELF" 1725 0 0 0 8 1 0 0 0 0 0 0 49 442 0 0 0
assert_bin "cuelw31_1726" "$CUEL_W31_ELF" 1726 0 0 0 8 0 0 1 0 0 0 0 49 442 0 0 0
assert_bin "cuelw31_1727" "$CUEL_W31_ELF" 1727 0 0 0 8 0 0 0 0 1 0 0 49 442 0 0 0
assert_bin "cuelw31_1728" "$CUEL_W31_ELF" 1728 0 0 0 8 0 0 0 0 0 0 0 48 442 0 0 0

# 49. gs_coreutils_elim_w32.elf (16q: 9 tests, 0 + 1741..1748)
CUEL_W32_ELF="$BIN_DIR/gs_coreutils_elim_w32.elf"
assert_bin "cuelw32_pass" "$CUEL_W32_ELF" 0    0 0 0 0 8 0 0 0 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1741" "$CUEL_W32_ELF" 1741 1 0 0 0 8 0 0 0 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1742" "$CUEL_W32_ELF" 1742 0 1 0 0 8 0 0 0 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1743" "$CUEL_W32_ELF" 1743 0 0 1 0 8 0 0 0 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1744" "$CUEL_W32_ELF" 1744 0 0 0 1 8 0 0 0 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1745" "$CUEL_W32_ELF" 1745 0 0 0 0 7 0 0 0 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1746" "$CUEL_W32_ELF" 1746 0 0 0 0 8 1 0 0 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1747" "$CUEL_W32_ELF" 1747 0 0 0 0 8 0 0 1 0 0 0 0 50 451 0 0
assert_bin "cuelw32_1748" "$CUEL_W32_ELF" 1748 0 0 0 0 8 0 0 0 0 0 0 0 49 451 0 0

# 50. gs_coreutils_elim_w33.elf (16q: 9 tests, 0 + 1761..1768)
CUEL_W33_ELF="$BIN_DIR/gs_coreutils_elim_w33.elf"
assert_bin "cuelw33_pass" "$CUEL_W33_ELF" 0    1 10 0 0 8 0 0 0 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1761" "$CUEL_W33_ELF" 1761 2 10 0 0 8 0 0 0 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1762" "$CUEL_W33_ELF" 1762 1 11 0 0 8 0 0 0 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1763" "$CUEL_W33_ELF" 1763 1 10 1 0 8 0 0 0 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1764" "$CUEL_W33_ELF" 1764 1 10 0 1 8 0 0 0 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1765" "$CUEL_W33_ELF" 1765 1 10 0 0 7 0 0 0 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1766" "$CUEL_W33_ELF" 1766 1 10 0 0 8 1 0 0 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1767" "$CUEL_W33_ELF" 1767 1 10 0 0 8 0 0 1 0 0 0 0 51 460 0 0
assert_bin "cuelw33_1768" "$CUEL_W33_ELF" 1768 1 10 0 0 8 0 0 0 0 0 0 0 50 460 0 0

# 51. gs_coreutils_elim_w34.elf (16q: 9 tests, 0 + 1781..1788)
CUEL_W34_ELF="$BIN_DIR/gs_coreutils_elim_w34.elf"
assert_bin "cuelw34_pass" "$CUEL_W34_ELF" 0    6 10 2 0 8 0 0 0 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1781" "$CUEL_W34_ELF" 1781 7 10 2 0 8 0 0 0 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1782" "$CUEL_W34_ELF" 1782 6 11 2 0 8 0 0 0 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1783" "$CUEL_W34_ELF" 1783 6 10 3 0 8 0 0 0 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1784" "$CUEL_W34_ELF" 1784 6 10 2 1 8 0 0 0 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1785" "$CUEL_W34_ELF" 1785 6 10 2 0 7 0 0 0 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1786" "$CUEL_W34_ELF" 1786 6 10 2 0 8 1 0 0 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1787" "$CUEL_W34_ELF" 1787 6 10 2 0 8 0 0 1 0 0 0 0 52 469 0 0
assert_bin "cuelw34_1788" "$CUEL_W34_ELF" 1788 6 10 2 0 8 0 0 0 0 0 0 0 51 469 0 0

# 52. gs_coreutils_elim_w35.elf (16q: 9 tests, 0 + 1801..1808)
CUEL_W35_ELF="$BIN_DIR/gs_coreutils_elim_w35.elf"
assert_bin "cuelw35_pass" "$CUEL_W35_ELF" 0    7 6 2 0 8 0 0 0 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1801" "$CUEL_W35_ELF" 1801 8 6 2 0 8 0 0 0 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1802" "$CUEL_W35_ELF" 1802 7 7 2 0 8 0 0 0 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1803" "$CUEL_W35_ELF" 1803 7 6 3 0 8 0 0 0 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1804" "$CUEL_W35_ELF" 1804 7 6 2 1 8 0 0 0 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1805" "$CUEL_W35_ELF" 1805 7 6 2 0 7 0 0 0 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1806" "$CUEL_W35_ELF" 1806 7 6 2 0 8 1 0 0 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1807" "$CUEL_W35_ELF" 1807 7 6 2 0 8 0 0 1 0 0 0 0 53 478 0 0
assert_bin "cuelw35_1808" "$CUEL_W35_ELF" 1808 7 6 2 0 8 0 0 0 0 0 0 0 52 478 0 0

# 53. gs_coreutils_elim_w36.elf (16q: 9 tests, 0 + 1821..1828)
CUEL_W36_ELF="$BIN_DIR/gs_coreutils_elim_w36.elf"
assert_bin "cuelw36_pass" "$CUEL_W36_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1821" "$CUEL_W36_ELF" 1821 6 6 2 0 8 0 0 0 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1822" "$CUEL_W36_ELF" 1822 5 7 2 0 8 0 0 0 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1823" "$CUEL_W36_ELF" 1823 5 6 3 0 8 0 0 0 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1824" "$CUEL_W36_ELF" 1824 5 6 2 1 8 0 0 0 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1825" "$CUEL_W36_ELF" 1825 5 6 2 0 7 0 0 0 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1826" "$CUEL_W36_ELF" 1826 5 6 2 0 8 1 0 0 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1827" "$CUEL_W36_ELF" 1827 5 6 2 0 8 0 0 1 0 0 0 0 54 487 0 0
assert_bin "cuelw36_1828" "$CUEL_W36_ELF" 1828 5 6 2 0 8 0 0 0 0 0 0 0 53 487 0 0

# 54. gs_coreutils_elim_w37.elf (16q: 9 tests, 0 + 1841..1848; 500+ milestone)
CUEL_W37_ELF="$BIN_DIR/gs_coreutils_elim_w37.elf"
assert_bin "cuelw37_pass" "$CUEL_W37_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1841" "$CUEL_W37_ELF" 1841 6 6 2 0 8 0 0 0 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1842" "$CUEL_W37_ELF" 1842 5 7 2 0 8 0 0 0 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1843" "$CUEL_W37_ELF" 1843 5 6 3 0 8 0 0 0 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1844" "$CUEL_W37_ELF" 1844 5 6 2 1 8 0 0 0 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1845" "$CUEL_W37_ELF" 1845 5 6 2 0 7 0 0 0 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1846" "$CUEL_W37_ELF" 1846 5 6 2 0 8 1 0 0 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1847" "$CUEL_W37_ELF" 1847 5 6 2 0 8 0 0 1 0 0 0 0 55 496 0 0
assert_bin "cuelw37_1848" "$CUEL_W37_ELF" 1848 5 6 2 0 8 0 0 0 0 0 0 0 54 496 0 0

# 55. gs_coreutils_elim_w38.elf (16q: 9 tests, 0 + 1861..1868; wired into gs-doctor.sh)
CUEL_W38_ELF="$BIN_DIR/gs_coreutils_elim_w38.elf"
assert_bin "cuelw38_pass" "$CUEL_W38_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1861" "$CUEL_W38_ELF" 1861 6 6 2 0 8 0 0 0 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1862" "$CUEL_W38_ELF" 1862 5 7 2 0 8 0 0 0 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1863" "$CUEL_W38_ELF" 1863 5 6 3 0 8 0 0 0 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1864" "$CUEL_W38_ELF" 1864 5 6 2 1 8 0 0 0 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1865" "$CUEL_W38_ELF" 1865 5 6 2 0 7 0 0 0 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1866" "$CUEL_W38_ELF" 1866 5 6 2 0 8 1 0 0 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1867" "$CUEL_W38_ELF" 1867 5 6 2 0 8 0 0 1 0 0 0 0 56 505 0 0
assert_bin "cuelw38_1868" "$CUEL_W38_ELF" 1868 5 6 2 0 8 0 0 0 0 0 0 0 55 505 0 0

# 56. gs_coreutils_elim_w39.elf (16q: 9 tests, 0 + 1881..1888; wired into gs-doctor.sh)
CUEL_W39_ELF="$BIN_DIR/gs_coreutils_elim_w39.elf"
assert_bin "cuelw39_pass" "$CUEL_W39_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1881" "$CUEL_W39_ELF" 1881 6 6 2 0 8 0 0 0 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1882" "$CUEL_W39_ELF" 1882 5 7 2 0 8 0 0 0 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1883" "$CUEL_W39_ELF" 1883 5 6 3 0 8 0 0 0 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1884" "$CUEL_W39_ELF" 1884 5 6 2 1 8 0 0 0 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1885" "$CUEL_W39_ELF" 1885 5 6 2 0 7 0 0 0 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1886" "$CUEL_W39_ELF" 1886 5 6 2 0 8 1 0 0 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1887" "$CUEL_W39_ELF" 1887 5 6 2 0 8 0 0 1 0 0 0 0 57 514 0 0
assert_bin "cuelw39_1888" "$CUEL_W39_ELF" 1888 5 6 2 0 8 0 0 0 0 0 0 0 56 514 0 0

# 57. gs_coreutils_elim_w40.elf (16q: 9 tests, 0 + 1901..1908; Jubilee W40, wired into gs-doctor.sh)
CUEL_W40_ELF="$BIN_DIR/gs_coreutils_elim_w40.elf"
assert_bin "cuelw40_pass" "$CUEL_W40_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1901" "$CUEL_W40_ELF" 1901 6 6 2 0 8 0 0 0 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1902" "$CUEL_W40_ELF" 1902 5 7 2 0 8 0 0 0 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1903" "$CUEL_W40_ELF" 1903 5 6 3 0 8 0 0 0 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1904" "$CUEL_W40_ELF" 1904 5 6 2 1 8 0 0 0 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1905" "$CUEL_W40_ELF" 1905 5 6 2 0 7 0 0 0 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1906" "$CUEL_W40_ELF" 1906 5 6 2 0 8 1 0 0 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1907" "$CUEL_W40_ELF" 1907 5 6 2 0 8 0 0 1 0 0 0 0 58 523 0 0
assert_bin "cuelw40_1908" "$CUEL_W40_ELF" 1908 5 6 2 0 8 0 0 0 0 0 0 0 57 523 0 0

# 58. gs_coreutils_elim_w41.elf (16q: 9 tests, 0 + 1921..1928; wired into gs-doctor.sh)
CUEL_W41_ELF="$BIN_DIR/gs_coreutils_elim_w41.elf"
assert_bin "cuelw41_pass" "$CUEL_W41_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1921" "$CUEL_W41_ELF" 1921 6 6 2 0 8 0 0 0 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1922" "$CUEL_W41_ELF" 1922 5 7 2 0 8 0 0 0 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1923" "$CUEL_W41_ELF" 1923 5 6 3 0 8 0 0 0 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1924" "$CUEL_W41_ELF" 1924 5 6 2 1 8 0 0 0 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1925" "$CUEL_W41_ELF" 1925 5 6 2 0 7 0 0 0 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1926" "$CUEL_W41_ELF" 1926 5 6 2 0 8 1 0 0 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1927" "$CUEL_W41_ELF" 1927 5 6 2 0 8 0 0 1 0 0 0 0 59 532 0 0
assert_bin "cuelw41_1928" "$CUEL_W41_ELF" 1928 5 6 2 0 8 0 0 0 0 0 0 0 58 532 0 0

# 59. gs_coreutils_elim_w42.elf (16q: 9 tests, 0 + 1941..1948; 60-ELF / 550-test milestone)
CUEL_W42_ELF="$BIN_DIR/gs_coreutils_elim_w42.elf"
assert_bin "cuelw42_pass" "$CUEL_W42_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1941" "$CUEL_W42_ELF" 1941 6 6 2 0 8 0 0 0 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1942" "$CUEL_W42_ELF" 1942 5 7 2 0 8 0 0 0 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1943" "$CUEL_W42_ELF" 1943 5 6 3 0 8 0 0 0 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1944" "$CUEL_W42_ELF" 1944 5 6 2 1 8 0 0 0 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1945" "$CUEL_W42_ELF" 1945 5 6 2 0 7 0 0 0 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1946" "$CUEL_W42_ELF" 1946 5 6 2 0 8 1 0 0 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1947" "$CUEL_W42_ELF" 1947 5 6 2 0 8 0 0 1 0 0 0 0 60 541 0 0
assert_bin "cuelw42_1948" "$CUEL_W42_ELF" 1948 5 6 2 0 8 0 0 0 0 0 0 0 59 541 0 0

# 60. gs_coreutils_elim_w43.elf (16q: 9 tests, 0 + 1961..1968; 61-ELF / 559-test, section 60)
CUEL_W43_ELF="$BIN_DIR/gs_coreutils_elim_w43.elf"
assert_bin "cuelw43_pass" "$CUEL_W43_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1961" "$CUEL_W43_ELF" 1961 6 6 2 0 8 0 0 0 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1962" "$CUEL_W43_ELF" 1962 5 7 2 0 8 0 0 0 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1963" "$CUEL_W43_ELF" 1963 5 6 3 0 8 0 0 0 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1964" "$CUEL_W43_ELF" 1964 5 6 2 1 8 0 0 0 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1965" "$CUEL_W43_ELF" 1965 5 6 2 0 7 0 0 0 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1966" "$CUEL_W43_ELF" 1966 5 6 2 0 8 1 0 0 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1967" "$CUEL_W43_ELF" 1967 5 6 2 0 8 0 0 1 0 0 0 0 61 550 0 0
assert_bin "cuelw43_1968" "$CUEL_W43_ELF" 1968 5 6 2 0 8 0 0 0 0 0 0 0 60 550 0 0

# 61. gs_coreutils_elim_w44.elf (16q: 9 tests, 0 + 1981..1988; 62-ELF / 568-test, section 61)
CUEL_W44_ELF="$BIN_DIR/gs_coreutils_elim_w44.elf"
assert_bin "cuelw44_pass" "$CUEL_W44_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1981" "$CUEL_W44_ELF" 1981 6 6 2 0 8 0 0 0 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1982" "$CUEL_W44_ELF" 1982 5 7 2 0 8 0 0 0 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1983" "$CUEL_W44_ELF" 1983 5 6 3 0 8 0 0 0 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1984" "$CUEL_W44_ELF" 1984 5 6 2 1 8 0 0 0 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1985" "$CUEL_W44_ELF" 1985 5 6 2 0 7 0 0 0 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1986" "$CUEL_W44_ELF" 1986 5 6 2 0 8 1 0 0 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1987" "$CUEL_W44_ELF" 1987 5 6 2 0 8 0 0 1 0 0 0 0 62 559 0 0
assert_bin "cuelw44_1988" "$CUEL_W44_ELF" 1988 5 6 2 0 8 0 0 0 0 0 0 0 61 559 0 0

# 62. gs_coreutils_elim_w45.elf (16q: 9 tests, 0 + 2001..2008; 63-ELF / 577-test, section 62)
CUEL_W45_ELF="$BIN_DIR/gs_coreutils_elim_w45.elf"
assert_bin "cuelw45_pass" "$CUEL_W45_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2001" "$CUEL_W45_ELF" 2001 6 6 2 0 8 0 0 0 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2002" "$CUEL_W45_ELF" 2002 5 7 2 0 8 0 0 0 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2003" "$CUEL_W45_ELF" 2003 5 6 3 0 8 0 0 0 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2004" "$CUEL_W45_ELF" 2004 5 6 2 1 8 0 0 0 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2005" "$CUEL_W45_ELF" 2005 5 6 2 0 7 0 0 0 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2006" "$CUEL_W45_ELF" 2006 5 6 2 0 8 1 0 0 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2007" "$CUEL_W45_ELF" 2007 5 6 2 0 8 0 0 1 0 0 0 0 63 568 0 0
assert_bin "cuelw45_2008" "$CUEL_W45_ELF" 2008 5 6 2 0 8 0 0 0 0 0 0 0 62 568 0 0

# 63. gs_coreutils_elim_w46.elf (16q: 9 tests, 0 + 2021..2028; 64-ELF / 586-test, section 63)
CUEL_W46_ELF="$BIN_DIR/gs_coreutils_elim_w46.elf"
assert_bin "cuelw46_pass" "$CUEL_W46_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2021" "$CUEL_W46_ELF" 2021 6 6 2 0 8 0 0 0 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2022" "$CUEL_W46_ELF" 2022 5 7 2 0 8 0 0 0 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2023" "$CUEL_W46_ELF" 2023 5 6 3 0 8 0 0 0 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2024" "$CUEL_W46_ELF" 2024 5 6 2 1 8 0 0 0 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2025" "$CUEL_W46_ELF" 2025 5 6 2 0 7 0 0 0 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2026" "$CUEL_W46_ELF" 2026 5 6 2 0 8 1 0 0 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2027" "$CUEL_W46_ELF" 2027 5 6 2 0 8 0 0 1 0 0 0 0 64 577 0 0
assert_bin "cuelw46_2028" "$CUEL_W46_ELF" 2028 5 6 2 0 8 0 0 0 0 0 0 0 63 577 0 0

# 64. gs_coreutils_elim_w47.elf (16q: 9 tests, 0 + 2041..2048; 65-ELF / 595-test, section 64)
CUEL_W47_ELF="$BIN_DIR/gs_coreutils_elim_w47.elf"
assert_bin "cuelw47_pass" "$CUEL_W47_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2041" "$CUEL_W47_ELF" 2041 6 6 2 0 8 0 0 0 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2042" "$CUEL_W47_ELF" 2042 5 7 2 0 8 0 0 0 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2043" "$CUEL_W47_ELF" 2043 5 6 3 0 8 0 0 0 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2044" "$CUEL_W47_ELF" 2044 5 6 2 1 8 0 0 0 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2045" "$CUEL_W47_ELF" 2045 5 6 2 0 7 0 0 0 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2046" "$CUEL_W47_ELF" 2046 5 6 2 0 8 1 0 0 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2047" "$CUEL_W47_ELF" 2047 5 6 2 0 8 0 0 1 0 0 0 0 65 586 0 0
assert_bin "cuelw47_2048" "$CUEL_W47_ELF" 2048 5 6 2 0 8 0 0 0 0 0 0 0 64 586 0 0

# 65. gs_coreutils_elim_w48.elf (16q: 9 tests, 0 + 2061..2068; 66-ELF / 604-test milestone, section 65)
CUEL_W48_ELF="$BIN_DIR/gs_coreutils_elim_w48.elf"
assert_bin "cuelw48_pass" "$CUEL_W48_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2061" "$CUEL_W48_ELF" 2061 6 6 2 0 8 0 0 0 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2062" "$CUEL_W48_ELF" 2062 5 7 2 0 8 0 0 0 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2063" "$CUEL_W48_ELF" 2063 5 6 3 0 8 0 0 0 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2064" "$CUEL_W48_ELF" 2064 5 6 2 1 8 0 0 0 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2065" "$CUEL_W48_ELF" 2065 5 6 2 0 7 0 0 0 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2066" "$CUEL_W48_ELF" 2066 5 6 2 0 8 1 0 0 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2067" "$CUEL_W48_ELF" 2067 5 6 2 0 8 0 0 1 0 0 0 0 66 595 0 0
assert_bin "cuelw48_2068" "$CUEL_W48_ELF" 2068 5 6 2 0 8 0 0 0 0 0 0 0 65 595 0 0

# 66. gs_coreutils_elim_w49.elf (16q: 9 tests, 0 + 2081..2088; 67-ELF / 613-test, section 66)
CUEL_W49_ELF="$BIN_DIR/gs_coreutils_elim_w49.elf"
assert_bin "cuelw49_pass" "$CUEL_W49_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2081" "$CUEL_W49_ELF" 2081 6 6 2 0 8 0 0 0 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2082" "$CUEL_W49_ELF" 2082 5 7 2 0 8 0 0 0 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2083" "$CUEL_W49_ELF" 2083 5 6 3 0 8 0 0 0 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2084" "$CUEL_W49_ELF" 2084 5 6 2 1 8 0 0 0 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2085" "$CUEL_W49_ELF" 2085 5 6 2 0 7 0 0 0 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2086" "$CUEL_W49_ELF" 2086 5 6 2 0 8 1 0 0 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2087" "$CUEL_W49_ELF" 2087 5 6 2 0 8 0 0 1 0 0 0 0 67 604 0 0
assert_bin "cuelw49_2088" "$CUEL_W49_ELF" 2088 5 6 2 0 8 0 0 0 0 0 0 0 66 604 0 0

# 67. gs_coreutils_elim_w50.elf (16q: 9 tests, 0 + 2101..2108; 68-ELF / 622-test, section 67)
CUEL_W50_ELF="$BIN_DIR/gs_coreutils_elim_w50.elf"
assert_bin "cuelw50_pass" "$CUEL_W50_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2101" "$CUEL_W50_ELF" 2101 6 6 2 0 8 0 0 0 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2102" "$CUEL_W50_ELF" 2102 5 7 2 0 8 0 0 0 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2103" "$CUEL_W50_ELF" 2103 5 6 3 0 8 0 0 0 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2104" "$CUEL_W50_ELF" 2104 5 6 2 1 8 0 0 0 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2105" "$CUEL_W50_ELF" 2105 5 6 2 0 7 0 0 0 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2106" "$CUEL_W50_ELF" 2106 5 6 2 0 8 1 0 0 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2107" "$CUEL_W50_ELF" 2107 5 6 2 0 8 0 0 1 0 0 0 0 68 613 0 0
assert_bin "cuelw50_2108" "$CUEL_W50_ELF" 2108 5 6 2 0 8 0 0 0 0 0 0 0 67 613 0 0

# 68. gs_coreutils_elim_w51.elf (16q: 9 tests, 0 + 2121..2128; 69-ELF / 631-test, section 68)
CUEL_W51_ELF="$BIN_DIR/gs_coreutils_elim_w51.elf"
assert_bin "cuelw51_pass" "$CUEL_W51_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2121" "$CUEL_W51_ELF" 2121 6 6 2 0 8 0 0 0 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2122" "$CUEL_W51_ELF" 2122 5 7 2 0 8 0 0 0 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2123" "$CUEL_W51_ELF" 2123 5 6 3 0 8 0 0 0 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2124" "$CUEL_W51_ELF" 2124 5 6 2 1 8 0 0 0 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2125" "$CUEL_W51_ELF" 2125 5 6 2 0 7 0 0 0 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2126" "$CUEL_W51_ELF" 2126 5 6 2 0 8 1 0 0 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2127" "$CUEL_W51_ELF" 2127 5 6 2 0 8 0 0 1 0 0 0 0 69 622 0 0
assert_bin "cuelw51_2128" "$CUEL_W51_ELF" 2128 5 6 2 0 8 0 0 0 0 0 0 0 68 622 0 0

# 69. gs_coreutils_elim_w52.elf (16q: 9 tests, 0 + 2141..2148; 70-ELF / 640-test, section 69)
CUEL_W52_ELF="$BIN_DIR/gs_coreutils_elim_w52.elf"
assert_bin "cuelw52_pass" "$CUEL_W52_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2141" "$CUEL_W52_ELF" 2141 6 6 2 0 8 0 0 0 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2142" "$CUEL_W52_ELF" 2142 5 7 2 0 8 0 0 0 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2143" "$CUEL_W52_ELF" 2143 5 6 3 0 8 0 0 0 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2144" "$CUEL_W52_ELF" 2144 5 6 2 1 8 0 0 0 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2145" "$CUEL_W52_ELF" 2145 5 6 2 0 7 0 0 0 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2146" "$CUEL_W52_ELF" 2146 5 6 2 0 8 1 0 0 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2147" "$CUEL_W52_ELF" 2147 5 6 2 0 8 0 0 1 0 0 0 0 70 631 0 0
assert_bin "cuelw52_2148" "$CUEL_W52_ELF" 2148 5 6 2 0 8 0 0 0 0 0 0 0 69 631 0 0

# 70. gs_coreutils_elim_w53.elf (16q: 9 tests, 0 + 2161..2168; 71-ELF / 649-test, section 70)
CUEL_W53_ELF="$BIN_DIR/gs_coreutils_elim_w53.elf"
assert_bin "cuelw53_pass" "$CUEL_W53_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2161" "$CUEL_W53_ELF" 2161 6 6 2 0 8 0 0 0 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2162" "$CUEL_W53_ELF" 2162 5 7 2 0 8 0 0 0 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2163" "$CUEL_W53_ELF" 2163 5 6 3 0 8 0 0 0 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2164" "$CUEL_W53_ELF" 2164 5 6 2 1 8 0 0 0 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2165" "$CUEL_W53_ELF" 2165 5 6 2 0 7 0 0 0 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2166" "$CUEL_W53_ELF" 2166 5 6 2 0 8 1 0 0 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2167" "$CUEL_W53_ELF" 2167 5 6 2 0 8 0 0 1 0 0 0 0 71 640 0 0
assert_bin "cuelw53_2168" "$CUEL_W53_ELF" 2168 5 6 2 0 8 0 0 0 0 0 0 0 70 640 0 0

# 71. gs_coreutils_elim_w54.elf (16q: 9 tests, 0 + 2181..2188; 72-ELF / 658-test, section 71)
CUEL_W54_ELF="$BIN_DIR/gs_coreutils_elim_w54.elf"
assert_bin "cuelw54_pass" "$CUEL_W54_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2181" "$CUEL_W54_ELF" 2181 6 6 2 0 8 0 0 0 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2182" "$CUEL_W54_ELF" 2182 5 7 2 0 8 0 0 0 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2183" "$CUEL_W54_ELF" 2183 5 6 3 0 8 0 0 0 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2184" "$CUEL_W54_ELF" 2184 5 6 2 1 8 0 0 0 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2185" "$CUEL_W54_ELF" 2185 5 6 2 0 7 0 0 0 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2186" "$CUEL_W54_ELF" 2186 5 6 2 0 8 1 0 0 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2187" "$CUEL_W54_ELF" 2187 5 6 2 0 8 0 0 1 0 0 0 0 72 649 0 0
assert_bin "cuelw54_2188" "$CUEL_W54_ELF" 2188 5 6 2 0 8 0 0 0 0 0 0 0 71 649 0 0

# 72. gs_coreutils_elim_w55.elf (16q: 9 tests, 0 + 2201..2208; 73-ELF / 667-test, section 72)
CUEL_W55_ELF="$BIN_DIR/gs_coreutils_elim_w55.elf"
assert_bin "cuelw55_pass" "$CUEL_W55_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2201" "$CUEL_W55_ELF" 2201 6 6 2 0 8 0 0 0 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2202" "$CUEL_W55_ELF" 2202 5 7 2 0 8 0 0 0 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2203" "$CUEL_W55_ELF" 2203 5 6 3 0 8 0 0 0 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2204" "$CUEL_W55_ELF" 2204 5 6 2 1 8 0 0 0 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2205" "$CUEL_W55_ELF" 2205 5 6 2 0 7 0 0 0 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2206" "$CUEL_W55_ELF" 2206 5 6 2 0 8 1 0 0 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2207" "$CUEL_W55_ELF" 2207 5 6 2 0 8 0 0 1 0 0 0 0 73 658 0 0
assert_bin "cuelw55_2208" "$CUEL_W55_ELF" 2208 5 6 2 0 8 0 0 0 0 0 0 0 72 658 0 0

# 73. gs_coreutils_elim_w56.elf (16q: 9 tests, 0 + 2209..2216; 74-ELF / 676-test, section 73)
CUEL_W56_ELF="$BIN_DIR/gs_coreutils_elim_w56.elf"
assert_bin "cuelw56_pass" "$CUEL_W56_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2209" "$CUEL_W56_ELF" 2209 6 6 2 0 8 0 0 0 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2210" "$CUEL_W56_ELF" 2210 5 7 2 0 8 0 0 0 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2211" "$CUEL_W56_ELF" 2211 5 6 3 0 8 0 0 0 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2212" "$CUEL_W56_ELF" 2212 5 6 2 1 8 0 0 0 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2213" "$CUEL_W56_ELF" 2213 5 6 2 0 7 0 0 0 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2214" "$CUEL_W56_ELF" 2214 5 6 2 0 8 1 0 0 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2215" "$CUEL_W56_ELF" 2215 5 6 2 0 8 0 0 1 0 0 0 0 74 667 0 0
assert_bin "cuelw56_2216" "$CUEL_W56_ELF" 2216 5 6 2 0 8 0 0 0 0 0 0 0 73 667 0 0

# 74. gs_coreutils_elim_w57.elf (16q: 9 tests, 0 + 2217..2224; 75-ELF / 685-test, section 74)
CUEL_W57_ELF="$BIN_DIR/gs_coreutils_elim_w57.elf"
assert_bin "cuelw57_pass" "$CUEL_W57_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2217" "$CUEL_W57_ELF" 2217 6 6 2 0 8 0 0 0 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2218" "$CUEL_W57_ELF" 2218 5 7 2 0 8 0 0 0 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2219" "$CUEL_W57_ELF" 2219 5 6 3 0 8 0 0 0 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2220" "$CUEL_W57_ELF" 2220 5 6 2 1 8 0 0 0 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2221" "$CUEL_W57_ELF" 2221 5 6 2 0 7 0 0 0 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2222" "$CUEL_W57_ELF" 2222 5 6 2 0 8 1 0 0 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2223" "$CUEL_W57_ELF" 2223 5 6 2 0 8 0 0 1 0 0 0 0 75 676 0 0
assert_bin "cuelw57_2224" "$CUEL_W57_ELF" 2224 5 6 2 0 8 0 0 0 0 0 0 0 74 676 0 0

# 75. gs_coreutils_elim_w58.elf (16q: 9 tests, 0 + 2225..2232; 76-ELF / 694-test, section 75)
CUEL_W58_ELF="$BIN_DIR/gs_coreutils_elim_w58.elf"
assert_bin "cuelw58_pass" "$CUEL_W58_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2225" "$CUEL_W58_ELF" 2225 6 6 2 0 8 0 0 0 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2226" "$CUEL_W58_ELF" 2226 5 7 2 0 8 0 0 0 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2227" "$CUEL_W58_ELF" 2227 5 6 3 0 8 0 0 0 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2228" "$CUEL_W58_ELF" 2228 5 6 2 1 8 0 0 0 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2229" "$CUEL_W58_ELF" 2229 5 6 2 0 7 0 0 0 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2230" "$CUEL_W58_ELF" 2230 5 6 2 0 8 1 0 0 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2231" "$CUEL_W58_ELF" 2231 5 6 2 0 8 0 0 1 0 0 0 0 76 685 0 0
assert_bin "cuelw58_2232" "$CUEL_W58_ELF" 2232 5 6 2 0 8 0 0 0 0 0 0 0 75 685 0 0

# 76. gs_coreutils_elim_w59.elf (16q: 9 tests, 0 + 2233..2240; 77-ELF / 703-test, section 76)
CUEL_W59_ELF="$BIN_DIR/gs_coreutils_elim_w59.elf"
assert_bin "cuelw59_pass" "$CUEL_W59_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2233" "$CUEL_W59_ELF" 2233 6 6 2 0 8 0 0 0 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2234" "$CUEL_W59_ELF" 2234 5 7 2 0 8 0 0 0 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2235" "$CUEL_W59_ELF" 2235 5 6 3 0 8 0 0 0 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2236" "$CUEL_W59_ELF" 2236 5 6 2 1 8 0 0 0 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2237" "$CUEL_W59_ELF" 2237 5 6 2 0 7 0 0 0 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2238" "$CUEL_W59_ELF" 2238 5 6 2 0 8 1 0 0 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2239" "$CUEL_W59_ELF" 2239 5 6 2 0 8 0 0 1 0 0 0 0 77 694 0 0
assert_bin "cuelw59_2240" "$CUEL_W59_ELF" 2240 5 6 2 0 8 0 0 0 0 0 0 0 76 694 0 0

# 77. gs_coreutils_elim_w60.elf (16q: 9 tests, 0 + 2241..2248; 78-ELF / 712-test, section 77)
CUEL_W60_ELF="$BIN_DIR/gs_coreutils_elim_w60.elf"
assert_bin "cuelw60_pass" "$CUEL_W60_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2241" "$CUEL_W60_ELF" 2241 6 6 2 0 8 0 0 0 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2242" "$CUEL_W60_ELF" 2242 5 7 2 0 8 0 0 0 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2243" "$CUEL_W60_ELF" 2243 5 6 3 0 8 0 0 0 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2244" "$CUEL_W60_ELF" 2244 5 6 2 1 8 0 0 0 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2245" "$CUEL_W60_ELF" 2245 5 6 2 0 7 0 0 0 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2246" "$CUEL_W60_ELF" 2246 5 6 2 0 8 1 0 0 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2247" "$CUEL_W60_ELF" 2247 5 6 2 0 8 0 0 1 0 0 0 0 78 703 0 0
assert_bin "cuelw60_2248" "$CUEL_W60_ELF" 2248 5 6 2 0 8 0 0 0 0 0 0 0 77 703 0 0

# 78. gs_coreutils_elim_w61.elf (16q: 9 tests, 0 + 2249..2256; 79-ELF / 721-test, section 78)
CUEL_W61_ELF="$BIN_DIR/gs_coreutils_elim_w61.elf"
assert_bin "cuelw61_pass" "$CUEL_W61_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2249" "$CUEL_W61_ELF" 2249 6 6 2 0 8 0 0 0 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2250" "$CUEL_W61_ELF" 2250 5 7 2 0 8 0 0 0 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2251" "$CUEL_W61_ELF" 2251 5 6 3 0 8 0 0 0 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2252" "$CUEL_W61_ELF" 2252 5 6 2 1 8 0 0 0 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2253" "$CUEL_W61_ELF" 2253 5 6 2 0 7 0 0 0 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2254" "$CUEL_W61_ELF" 2254 5 6 2 0 8 1 0 0 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2255" "$CUEL_W61_ELF" 2255 5 6 2 0 8 0 0 1 0 0 0 0 79 712 0 0
assert_bin "cuelw61_2256" "$CUEL_W61_ELF" 2256 5 6 2 0 8 0 0 0 0 0 0 0 78 712 0 0

# 79. gs_coreutils_elim_w62.elf (16q: 9 tests, 0 + 2257..2264; 80-ELF / 730-test, section 79)
CUEL_W62_ELF="$BIN_DIR/gs_coreutils_elim_w62.elf"
assert_bin "cuelw62_pass" "$CUEL_W62_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2257" "$CUEL_W62_ELF" 2257 6 6 2 0 8 0 0 0 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2258" "$CUEL_W62_ELF" 2258 5 7 2 0 8 0 0 0 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2259" "$CUEL_W62_ELF" 2259 5 6 3 0 8 0 0 0 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2260" "$CUEL_W62_ELF" 2260 5 6 2 1 8 0 0 0 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2261" "$CUEL_W62_ELF" 2261 5 6 2 0 7 0 0 0 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2262" "$CUEL_W62_ELF" 2262 5 6 2 0 8 1 0 0 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2263" "$CUEL_W62_ELF" 2263 5 6 2 0 8 0 0 1 0 0 0 0 80 721 0 0
assert_bin "cuelw62_2264" "$CUEL_W62_ELF" 2264 5 6 2 0 8 0 0 0 0 0 0 0 79 721 0 0

# 80. gs_coreutils_elim_w63.elf (16q: 9 tests, 0 + 2265..2272; 81-ELF / 739-test, section 80)
CUEL_W63_ELF="$BIN_DIR/gs_coreutils_elim_w63.elf"
assert_bin "cuelw63_pass" "$CUEL_W63_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2265" "$CUEL_W63_ELF" 2265 6 6 2 0 8 0 0 0 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2266" "$CUEL_W63_ELF" 2266 5 7 2 0 8 0 0 0 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2267" "$CUEL_W63_ELF" 2267 5 6 3 0 8 0 0 0 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2268" "$CUEL_W63_ELF" 2268 5 6 2 1 8 0 0 0 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2269" "$CUEL_W63_ELF" 2269 5 6 2 0 7 0 0 0 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2270" "$CUEL_W63_ELF" 2270 5 6 2 0 8 1 0 0 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2271" "$CUEL_W63_ELF" 2271 5 6 2 0 8 0 0 1 0 0 0 0 81 730 0 0
assert_bin "cuelw63_2272" "$CUEL_W63_ELF" 2272 5 6 2 0 8 0 0 0 0 0 0 0 80 730 0 0

# 81. gs_coreutils_elim_w64.elf (16q: 9 tests, 0 + 2273..2280; 82-ELF / 748-test, section 81)
CUEL_W64_ELF="$BIN_DIR/gs_coreutils_elim_w64.elf"
assert_bin "cuelw64_pass" "$CUEL_W64_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2273" "$CUEL_W64_ELF" 2273 6 6 2 0 8 0 0 0 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2274" "$CUEL_W64_ELF" 2274 5 7 2 0 8 0 0 0 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2275" "$CUEL_W64_ELF" 2275 5 6 3 0 8 0 0 0 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2276" "$CUEL_W64_ELF" 2276 5 6 2 1 8 0 0 0 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2277" "$CUEL_W64_ELF" 2277 5 6 2 0 7 0 0 0 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2278" "$CUEL_W64_ELF" 2278 5 6 2 0 8 1 0 0 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2279" "$CUEL_W64_ELF" 2279 5 6 2 0 8 0 0 1 0 0 0 0 82 739 0 0
assert_bin "cuelw64_2280" "$CUEL_W64_ELF" 2280 5 6 2 0 8 0 0 0 0 0 0 0 81 739 0 0

# 82. gs_coreutils_elim_w65.elf (16q: 9 tests, 0 + 2281..2288; 83-ELF / 757-test, section 82)
CUEL_W65_ELF="$BIN_DIR/gs_coreutils_elim_w65.elf"
assert_bin "cuelw65_pass" "$CUEL_W65_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2281" "$CUEL_W65_ELF" 2281 6 6 2 0 8 0 0 0 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2282" "$CUEL_W65_ELF" 2282 5 7 2 0 8 0 0 0 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2283" "$CUEL_W65_ELF" 2283 5 6 3 0 8 0 0 0 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2284" "$CUEL_W65_ELF" 2284 5 6 2 1 8 0 0 0 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2285" "$CUEL_W65_ELF" 2285 5 6 2 0 7 0 0 0 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2286" "$CUEL_W65_ELF" 2286 5 6 2 0 8 1 0 0 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2287" "$CUEL_W65_ELF" 2287 5 6 2 0 8 0 0 1 0 0 0 0 83 748 0 0
assert_bin "cuelw65_2288" "$CUEL_W65_ELF" 2288 5 6 2 0 8 0 0 0 0 0 0 0 82 748 0 0

# 83. gs_coreutils_elim_w66.elf (16q: 9 tests, 0 + 2289..2296; 84-ELF / 766-test, section 83)
CUEL_W66_ELF="$BIN_DIR/gs_coreutils_elim_w66.elf"
assert_bin "cuelw66_pass" "$CUEL_W66_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2289" "$CUEL_W66_ELF" 2289 6 6 2 0 8 0 0 0 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2290" "$CUEL_W66_ELF" 2290 5 7 2 0 8 0 0 0 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2291" "$CUEL_W66_ELF" 2291 5 6 3 0 8 0 0 0 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2292" "$CUEL_W66_ELF" 2292 5 6 2 1 8 0 0 0 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2293" "$CUEL_W66_ELF" 2293 5 6 2 0 7 0 0 0 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2294" "$CUEL_W66_ELF" 2294 5 6 2 0 8 1 0 0 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2295" "$CUEL_W66_ELF" 2295 5 6 2 0 8 0 0 1 0 0 0 0 84 757 0 0
assert_bin "cuelw66_2296" "$CUEL_W66_ELF" 2296 5 6 2 0 8 0 0 0 0 0 0 0 83 757 0 0

# 84. gs_coreutils_elim_w67.elf (16q: 9 tests, 0 + 2297..2304; 85-ELF / 775-test, section 84)
CUEL_W67_ELF="$BIN_DIR/gs_coreutils_elim_w67.elf"
assert_bin "cuelw67_pass" "$CUEL_W67_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2297" "$CUEL_W67_ELF" 2297 6 6 2 0 8 0 0 0 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2298" "$CUEL_W67_ELF" 2298 5 7 2 0 8 0 0 0 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2299" "$CUEL_W67_ELF" 2299 5 6 3 0 8 0 0 0 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2300" "$CUEL_W67_ELF" 2300 5 6 2 1 8 0 0 0 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2301" "$CUEL_W67_ELF" 2301 5 6 2 0 7 0 0 0 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2302" "$CUEL_W67_ELF" 2302 5 6 2 0 8 1 0 0 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2303" "$CUEL_W67_ELF" 2303 5 6 2 0 8 0 0 1 0 0 0 0 85 766 0 0
assert_bin "cuelw67_2304" "$CUEL_W67_ELF" 2304 5 6 2 0 8 0 0 0 0 0 0 0 84 766 0 0

# 85. gs_coreutils_elim_w68.elf (16q: 9 tests, 0 + 2305..2312; 86-ELF / 784-test, section 85)
CUEL_W68_ELF="$BIN_DIR/gs_coreutils_elim_w68.elf"
assert_bin "cuelw68_pass" "$CUEL_W68_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2305" "$CUEL_W68_ELF" 2305 6 6 2 0 8 0 0 0 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2306" "$CUEL_W68_ELF" 2306 5 7 2 0 8 0 0 0 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2307" "$CUEL_W68_ELF" 2307 5 6 3 0 8 0 0 0 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2308" "$CUEL_W68_ELF" 2308 5 6 2 1 8 0 0 0 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2309" "$CUEL_W68_ELF" 2309 5 6 2 0 7 0 0 0 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2310" "$CUEL_W68_ELF" 2310 5 6 2 0 8 1 0 0 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2311" "$CUEL_W68_ELF" 2311 5 6 2 0 8 0 0 1 0 0 0 0 86 775 0 0
assert_bin "cuelw68_2312" "$CUEL_W68_ELF" 2312 5 6 2 0 8 0 0 0 0 0 0 0 85 775 0 0

# 86. gs_coreutils_elim_w69.elf (16q: 9 tests, 0 + 2313..2320; 87-ELF / 793-test, section 86)
CUEL_W69_ELF="$BIN_DIR/gs_coreutils_elim_w69.elf"
assert_bin "cuelw69_pass" "$CUEL_W69_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2313" "$CUEL_W69_ELF" 2313 6 6 2 0 8 0 0 0 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2314" "$CUEL_W69_ELF" 2314 5 7 2 0 8 0 0 0 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2315" "$CUEL_W69_ELF" 2315 5 6 3 0 8 0 0 0 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2316" "$CUEL_W69_ELF" 2316 5 6 2 1 8 0 0 0 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2317" "$CUEL_W69_ELF" 2317 5 6 2 0 7 0 0 0 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2318" "$CUEL_W69_ELF" 2318 5 6 2 0 8 1 0 0 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2319" "$CUEL_W69_ELF" 2319 5 6 2 0 8 0 0 1 0 0 0 0 87 784 0 0
assert_bin "cuelw69_2320" "$CUEL_W69_ELF" 2320 5 6 2 0 8 0 0 0 0 0 0 0 86 784 0 0

# 87. gs_coreutils_elim_w70.elf (16q: 9 tests, 0 + 2321..2328; 88-ELF / 802-test, section 87)
CUEL_W70_ELF="$BIN_DIR/gs_coreutils_elim_w70.elf"
assert_bin "cuelw70_pass" "$CUEL_W70_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2321" "$CUEL_W70_ELF" 2321 6 6 2 0 8 0 0 0 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2322" "$CUEL_W70_ELF" 2322 5 7 2 0 8 0 0 0 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2323" "$CUEL_W70_ELF" 2323 5 6 3 0 8 0 0 0 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2324" "$CUEL_W70_ELF" 2324 5 6 2 1 8 0 0 0 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2325" "$CUEL_W70_ELF" 2325 5 6 2 0 7 0 0 0 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2326" "$CUEL_W70_ELF" 2326 5 6 2 0 8 1 0 0 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2327" "$CUEL_W70_ELF" 2327 5 6 2 0 8 0 0 1 0 0 0 0 88 793 0 0
assert_bin "cuelw70_2328" "$CUEL_W70_ELF" 2328 5 6 2 0 8 0 0 0 0 0 0 0 87 793 0 0

# 88. gs_coreutils_elim_w71.elf (16q: 9 tests, 0 + 2329..2336; 89-ELF / 811-test, section 88)
CUEL_W71_ELF="$BIN_DIR/gs_coreutils_elim_w71.elf"
assert_bin "cuelw71_pass" "$CUEL_W71_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2329" "$CUEL_W71_ELF" 2329 6 6 2 0 8 0 0 0 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2330" "$CUEL_W71_ELF" 2330 5 7 2 0 8 0 0 0 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2331" "$CUEL_W71_ELF" 2331 5 6 3 0 8 0 0 0 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2332" "$CUEL_W71_ELF" 2332 5 6 2 1 8 0 0 0 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2333" "$CUEL_W71_ELF" 2333 5 6 2 0 7 0 0 0 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2334" "$CUEL_W71_ELF" 2334 5 6 2 0 8 1 0 0 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2335" "$CUEL_W71_ELF" 2335 5 6 2 0 8 0 0 1 0 0 0 0 89 802 0 0
assert_bin "cuelw71_2336" "$CUEL_W71_ELF" 2336 5 6 2 0 8 0 0 0 0 0 0 0 88 802 0 0

# 89. gs_coreutils_elim_w72.elf (16q: 9 tests, 0 + 2337..2344; 90-ELF / 820-test, section 89)
CUEL_W72_ELF="$BIN_DIR/gs_coreutils_elim_w72.elf"
assert_bin "cuelw72_pass" "$CUEL_W72_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2337" "$CUEL_W72_ELF" 2337 6 6 2 0 8 0 0 0 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2338" "$CUEL_W72_ELF" 2338 5 7 2 0 8 0 0 0 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2339" "$CUEL_W72_ELF" 2339 5 6 3 0 8 0 0 0 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2340" "$CUEL_W72_ELF" 2340 5 6 2 1 8 0 0 0 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2341" "$CUEL_W72_ELF" 2341 5 6 2 0 7 0 0 0 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2342" "$CUEL_W72_ELF" 2342 5 6 2 0 8 1 0 0 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2343" "$CUEL_W72_ELF" 2343 5 6 2 0 8 0 0 1 0 0 0 0 90 811 0 0
assert_bin "cuelw72_2344" "$CUEL_W72_ELF" 2344 5 6 2 0 8 0 0 0 0 0 0 0 89 811 0 0

# 90. gs_coreutils_elim_w73.elf (16q: 9 tests, 0 + 2345..2352; 91-ELF / 829-test, section 90)
CUEL_W73_ELF="$BIN_DIR/gs_coreutils_elim_w73.elf"
assert_bin "cuelw73_pass" "$CUEL_W73_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2345" "$CUEL_W73_ELF" 2345 6 6 2 0 8 0 0 0 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2346" "$CUEL_W73_ELF" 2346 5 7 2 0 8 0 0 0 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2347" "$CUEL_W73_ELF" 2347 5 6 3 0 8 0 0 0 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2348" "$CUEL_W73_ELF" 2348 5 6 2 1 8 0 0 0 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2349" "$CUEL_W73_ELF" 2349 5 6 2 0 7 0 0 0 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2350" "$CUEL_W73_ELF" 2350 5 6 2 0 8 1 0 0 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2351" "$CUEL_W73_ELF" 2351 5 6 2 0 8 0 0 1 0 0 0 0 91 820 0 0
assert_bin "cuelw73_2352" "$CUEL_W73_ELF" 2352 5 6 2 0 8 0 0 0 0 0 0 0 90 820 0 0

# 91. gs_coreutils_elim_w74.elf (16q: 9 tests, 0 + 2353..2360; 92-ELF / 838-test, section 91)
CUEL_W74_ELF="$BIN_DIR/gs_coreutils_elim_w74.elf"
assert_bin "cuelw74_pass" "$CUEL_W74_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2353" "$CUEL_W74_ELF" 2353 6 6 2 0 8 0 0 0 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2354" "$CUEL_W74_ELF" 2354 5 7 2 0 8 0 0 0 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2355" "$CUEL_W74_ELF" 2355 5 6 3 0 8 0 0 0 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2356" "$CUEL_W74_ELF" 2356 5 6 2 1 8 0 0 0 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2357" "$CUEL_W74_ELF" 2357 5 6 2 0 7 0 0 0 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2358" "$CUEL_W74_ELF" 2358 5 6 2 0 8 1 0 0 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2359" "$CUEL_W74_ELF" 2359 5 6 2 0 8 0 0 1 0 0 0 0 92 829 0 0
assert_bin "cuelw74_2360" "$CUEL_W74_ELF" 2360 5 6 2 0 8 0 0 0 0 0 0 0 91 829 0 0

# 92. gs_coreutils_elim_w75.elf (16q: 9 tests, 0 + 2361..2368; 93-ELF / 847-test, section 92)
CUEL_W75_ELF="$BIN_DIR/gs_coreutils_elim_w75.elf"
assert_bin "cuelw75_pass" "$CUEL_W75_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2361" "$CUEL_W75_ELF" 2361 6 6 2 0 8 0 0 0 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2362" "$CUEL_W75_ELF" 2362 5 7 2 0 8 0 0 0 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2363" "$CUEL_W75_ELF" 2363 5 6 3 0 8 0 0 0 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2364" "$CUEL_W75_ELF" 2364 5 6 2 1 8 0 0 0 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2365" "$CUEL_W75_ELF" 2365 5 6 2 0 7 0 0 0 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2366" "$CUEL_W75_ELF" 2366 5 6 2 0 8 1 0 0 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2367" "$CUEL_W75_ELF" 2367 5 6 2 0 8 0 0 1 0 0 0 0 93 838 0 0
assert_bin "cuelw75_2368" "$CUEL_W75_ELF" 2368 5 6 2 0 8 0 0 0 0 0 0 0 92 838 0 0

# 93. gs_coreutils_elim_w76.elf (16q: 9 tests, 0 + 2369..2376; 94-ELF / 856-test, section 93)
CUEL_W76_ELF="$BIN_DIR/gs_coreutils_elim_w76.elf"
assert_bin "cuelw76_pass" "$CUEL_W76_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2369" "$CUEL_W76_ELF" 2369 6 6 2 0 8 0 0 0 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2370" "$CUEL_W76_ELF" 2370 5 7 2 0 8 0 0 0 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2371" "$CUEL_W76_ELF" 2371 5 6 3 0 8 0 0 0 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2372" "$CUEL_W76_ELF" 2372 5 6 2 1 8 0 0 0 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2373" "$CUEL_W76_ELF" 2373 5 6 2 0 7 0 0 0 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2374" "$CUEL_W76_ELF" 2374 5 6 2 0 8 1 0 0 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2375" "$CUEL_W76_ELF" 2375 5 6 2 0 8 0 0 1 0 0 0 0 94 847 0 0
assert_bin "cuelw76_2376" "$CUEL_W76_ELF" 2376 5 6 2 0 8 0 0 0 0 0 0 0 93 847 0 0

# 94. gs_coreutils_elim_w77.elf (16q: 9 tests, 0 + 2377..2384; 95-ELF / 865-test, section 94)
CUEL_W77_ELF="$BIN_DIR/gs_coreutils_elim_w77.elf"
assert_bin "cuelw77_pass" "$CUEL_W77_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2377" "$CUEL_W77_ELF" 2377 6 6 2 0 8 0 0 0 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2378" "$CUEL_W77_ELF" 2378 5 7 2 0 8 0 0 0 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2379" "$CUEL_W77_ELF" 2379 5 6 3 0 8 0 0 0 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2380" "$CUEL_W77_ELF" 2380 5 6 2 1 8 0 0 0 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2381" "$CUEL_W77_ELF" 2381 5 6 2 0 7 0 0 0 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2382" "$CUEL_W77_ELF" 2382 5 6 2 0 8 1 0 0 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2383" "$CUEL_W77_ELF" 2383 5 6 2 0 8 0 0 1 0 0 0 0 95 856 0 0
assert_bin "cuelw77_2384" "$CUEL_W77_ELF" 2384 5 6 2 0 8 0 0 0 0 0 0 0 94 856 0 0

# 95. gs_coreutils_elim_w78.elf (16q: 9 tests, 0 + 2385..2392; 96-ELF / 874-test, section 95)
CUEL_W78_ELF="$BIN_DIR/gs_coreutils_elim_w78.elf"
assert_bin "cuelw78_pass" "$CUEL_W78_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2385" "$CUEL_W78_ELF" 2385 6 6 2 0 8 0 0 0 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2386" "$CUEL_W78_ELF" 2386 5 7 2 0 8 0 0 0 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2387" "$CUEL_W78_ELF" 2387 5 6 3 0 8 0 0 0 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2388" "$CUEL_W78_ELF" 2388 5 6 2 1 8 0 0 0 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2389" "$CUEL_W78_ELF" 2389 5 6 2 0 7 0 0 0 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2390" "$CUEL_W78_ELF" 2390 5 6 2 0 8 1 0 0 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2391" "$CUEL_W78_ELF" 2391 5 6 2 0 8 0 0 1 0 0 0 0 96 865 0 0
assert_bin "cuelw78_2392" "$CUEL_W78_ELF" 2392 5 6 2 0 8 0 0 0 0 0 0 0 95 865 0 0

# 96. gs_coreutils_elim_w79.elf (16q: 9 tests, 0 + 2393..2400; 97-ELF / 883-test, section 96)
CUEL_W79_ELF="$BIN_DIR/gs_coreutils_elim_w79.elf"
assert_bin "cuelw79_pass" "$CUEL_W79_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2393" "$CUEL_W79_ELF" 2393 6 6 2 0 8 0 0 0 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2394" "$CUEL_W79_ELF" 2394 5 7 2 0 8 0 0 0 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2395" "$CUEL_W79_ELF" 2395 5 6 3 0 8 0 0 0 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2396" "$CUEL_W79_ELF" 2396 5 6 2 1 8 0 0 0 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2397" "$CUEL_W79_ELF" 2397 5 6 2 0 7 0 0 0 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2398" "$CUEL_W79_ELF" 2398 5 6 2 0 8 1 0 0 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2399" "$CUEL_W79_ELF" 2399 5 6 2 0 8 0 0 1 0 0 0 0 97 874 0 0
assert_bin "cuelw79_2400" "$CUEL_W79_ELF" 2400 5 6 2 0 8 0 0 0 0 0 0 0 96 874 0 0

# 97. gs_coreutils_elim_w80.elf (16q: 9 tests, 0 + 2401..2408; 98-ELF / 892-test, section 97)
CUEL_W80_ELF="$BIN_DIR/gs_coreutils_elim_w80.elf"
assert_bin "cuelw80_pass" "$CUEL_W80_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2401" "$CUEL_W80_ELF" 2401 6 6 2 0 8 0 0 0 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2402" "$CUEL_W80_ELF" 2402 5 7 2 0 8 0 0 0 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2403" "$CUEL_W80_ELF" 2403 5 6 3 0 8 0 0 0 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2404" "$CUEL_W80_ELF" 2404 5 6 2 1 8 0 0 0 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2405" "$CUEL_W80_ELF" 2405 5 6 2 0 7 0 0 0 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2406" "$CUEL_W80_ELF" 2406 5 6 2 0 8 1 0 0 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2407" "$CUEL_W80_ELF" 2407 5 6 2 0 8 0 0 1 0 0 0 0 98 883 0 0
assert_bin "cuelw80_2408" "$CUEL_W80_ELF" 2408 5 6 2 0 8 0 0 0 0 0 0 0 97 883 0 0

# 98. gs_coreutils_elim_w81.elf (16q: 9 tests, 0 + 2409..2416; 99-ELF / 901-test, section 98)
CUEL_W81_ELF="$BIN_DIR/gs_coreutils_elim_w81.elf"
assert_bin "cuelw81_pass" "$CUEL_W81_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2409" "$CUEL_W81_ELF" 2409 6 6 2 0 8 0 0 0 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2410" "$CUEL_W81_ELF" 2410 5 7 2 0 8 0 0 0 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2411" "$CUEL_W81_ELF" 2411 5 6 3 0 8 0 0 0 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2412" "$CUEL_W81_ELF" 2412 5 6 2 1 8 0 0 0 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2413" "$CUEL_W81_ELF" 2413 5 6 2 0 7 0 0 0 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2414" "$CUEL_W81_ELF" 2414 5 6 2 0 8 1 0 0 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2415" "$CUEL_W81_ELF" 2415 5 6 2 0 8 0 0 1 0 0 0 0 99 892 0 0
assert_bin "cuelw81_2416" "$CUEL_W81_ELF" 2416 5 6 2 0 8 0 0 0 0 0 0 0 98 892 0 0

# 99. gs_coreutils_elim_w82.elf (16q: 9 tests, 0 + 2417..2424; 100-ELF / 910-test, section 99)
CUEL_W82_ELF="$BIN_DIR/gs_coreutils_elim_w82.elf"
assert_bin "cuelw82_pass" "$CUEL_W82_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2417" "$CUEL_W82_ELF" 2417 6 6 2 0 8 0 0 0 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2418" "$CUEL_W82_ELF" 2418 5 7 2 0 8 0 0 0 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2419" "$CUEL_W82_ELF" 2419 5 6 3 0 8 0 0 0 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2420" "$CUEL_W82_ELF" 2420 5 6 2 1 8 0 0 0 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2421" "$CUEL_W82_ELF" 2421 5 6 2 0 7 0 0 0 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2422" "$CUEL_W82_ELF" 2422 5 6 2 0 8 1 0 0 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2423" "$CUEL_W82_ELF" 2423 5 6 2 0 8 0 0 1 0 0 0 0 100 901 0 0
assert_bin "cuelw82_2424" "$CUEL_W82_ELF" 2424 5 6 2 0 8 0 0 0 0 0 0 0 99  901 0 0

# 100. gs_coreutils_elim_w83.elf (16q: 9 tests, 0 + 2425..2432; 101-ELF / 919-test, section 100)
CUEL_W83_ELF="$BIN_DIR/gs_coreutils_elim_w83.elf"
assert_bin "cuelw83_pass" "$CUEL_W83_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2425" "$CUEL_W83_ELF" 2425 6 6 2 0 8 0 0 0 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2426" "$CUEL_W83_ELF" 2426 5 7 2 0 8 0 0 0 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2427" "$CUEL_W83_ELF" 2427 5 6 3 0 8 0 0 0 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2428" "$CUEL_W83_ELF" 2428 5 6 2 1 8 0 0 0 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2429" "$CUEL_W83_ELF" 2429 5 6 2 0 7 0 0 0 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2430" "$CUEL_W83_ELF" 2430 5 6 2 0 8 1 0 0 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2431" "$CUEL_W83_ELF" 2431 5 6 2 0 8 0 0 1 0 0 0 0 101 910 0 0
assert_bin "cuelw83_2432" "$CUEL_W83_ELF" 2432 5 6 2 0 8 0 0 0 0 0 0 0 100 910 0 0

# 101. gs_coreutils_elim_w84.elf (16q: 9 tests, 0 + 2433..2440; 102-ELF / 928-test, section 101)
CUEL_W84_ELF="$BIN_DIR/gs_coreutils_elim_w84.elf"
assert_bin "cuelw84_pass" "$CUEL_W84_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2433" "$CUEL_W84_ELF" 2433 6 6 2 0 8 0 0 0 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2434" "$CUEL_W84_ELF" 2434 5 7 2 0 8 0 0 0 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2435" "$CUEL_W84_ELF" 2435 5 6 3 0 8 0 0 0 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2436" "$CUEL_W84_ELF" 2436 5 6 2 1 8 0 0 0 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2437" "$CUEL_W84_ELF" 2437 5 6 2 0 7 0 0 0 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2438" "$CUEL_W84_ELF" 2438 5 6 2 0 8 1 0 0 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2439" "$CUEL_W84_ELF" 2439 5 6 2 0 8 0 0 1 0 0 0 0 102 919 0 0
assert_bin "cuelw84_2440" "$CUEL_W84_ELF" 2440 5 6 2 0 8 0 0 0 0 0 0 0 101 919 0 0

# 102. gs_coreutils_elim_w85.elf (16q: 9 tests, 0 + 2441..2448; 103-ELF / 937-test, section 102)
CUEL_W85_ELF="$BIN_DIR/gs_coreutils_elim_w85.elf"
assert_bin "cuelw85_pass" "$CUEL_W85_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2441" "$CUEL_W85_ELF" 2441 6 6 2 0 8 0 0 0 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2442" "$CUEL_W85_ELF" 2442 5 7 2 0 8 0 0 0 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2443" "$CUEL_W85_ELF" 2443 5 6 3 0 8 0 0 0 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2444" "$CUEL_W85_ELF" 2444 5 6 2 1 8 0 0 0 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2445" "$CUEL_W85_ELF" 2445 5 6 2 0 7 0 0 0 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2446" "$CUEL_W85_ELF" 2446 5 6 2 0 8 1 0 0 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2447" "$CUEL_W85_ELF" 2447 5 6 2 0 8 0 0 1 0 0 0 0 103 928 0 0
assert_bin "cuelw85_2448" "$CUEL_W85_ELF" 2448 5 6 2 0 8 0 0 0 0 0 0 0 102 928 0 0

# 103. gs_coreutils_elim_w86.elf (16q: 9 tests, 0 + 2449..2456; 104-ELF / 946-test, section 103)
CUEL_W86_ELF="$BIN_DIR/gs_coreutils_elim_w86.elf"
assert_bin "cuelw86_pass" "$CUEL_W86_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2449" "$CUEL_W86_ELF" 2449 6 6 2 0 8 0 0 0 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2450" "$CUEL_W86_ELF" 2450 5 7 2 0 8 0 0 0 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2451" "$CUEL_W86_ELF" 2451 5 6 3 0 8 0 0 0 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2452" "$CUEL_W86_ELF" 2452 5 6 2 1 8 0 0 0 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2453" "$CUEL_W86_ELF" 2453 5 6 2 0 7 0 0 0 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2454" "$CUEL_W86_ELF" 2454 5 6 2 0 8 1 0 0 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2455" "$CUEL_W86_ELF" 2455 5 6 2 0 8 0 0 1 0 0 0 0 104 937 0 0
assert_bin "cuelw86_2456" "$CUEL_W86_ELF" 2456 5 6 2 0 8 0 0 0 0 0 0 0 103 937 0 0

# 104. gs_coreutils_elim_w87.elf (16q: 9 tests, 0 + 2457..2464; 105-ELF / 955-test, section 104)
CUEL_W87_ELF="$BIN_DIR/gs_coreutils_elim_w87.elf"
assert_bin "cuelw87_pass" "$CUEL_W87_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2457" "$CUEL_W87_ELF" 2457 6 6 2 0 8 0 0 0 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2458" "$CUEL_W87_ELF" 2458 5 7 2 0 8 0 0 0 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2459" "$CUEL_W87_ELF" 2459 5 6 3 0 8 0 0 0 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2460" "$CUEL_W87_ELF" 2460 5 6 2 1 8 0 0 0 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2461" "$CUEL_W87_ELF" 2461 5 6 2 0 7 0 0 0 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2462" "$CUEL_W87_ELF" 2462 5 6 2 0 8 1 0 0 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2463" "$CUEL_W87_ELF" 2463 5 6 2 0 8 0 0 1 0 0 0 0 105 946 0 0
assert_bin "cuelw87_2464" "$CUEL_W87_ELF" 2464 5 6 2 0 8 0 0 0 0 0 0 0 104 946 0 0

# 105. gs_coreutils_elim_w88.elf (16q: 9 tests, 0 + 2465..2472; 106-ELF / 964-test, section 105)
CUEL_W88_ELF="$BIN_DIR/gs_coreutils_elim_w88.elf"
assert_bin "cuelw88_pass" "$CUEL_W88_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2465" "$CUEL_W88_ELF" 2465 6 6 2 0 8 0 0 0 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2466" "$CUEL_W88_ELF" 2466 5 7 2 0 8 0 0 0 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2467" "$CUEL_W88_ELF" 2467 5 6 3 0 8 0 0 0 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2468" "$CUEL_W88_ELF" 2468 5 6 2 1 8 0 0 0 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2469" "$CUEL_W88_ELF" 2469 5 6 2 0 7 0 0 0 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2470" "$CUEL_W88_ELF" 2470 5 6 2 0 8 1 0 0 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2471" "$CUEL_W88_ELF" 2471 5 6 2 0 8 0 0 1 0 0 0 0 106 955 0 0
assert_bin "cuelw88_2472" "$CUEL_W88_ELF" 2472 5 6 2 0 8 0 0 0 0 0 0 0 105 955 0 0

# 106. gs_coreutils_elim_w89.elf (16q: 9 tests, 0 + 2473..2480; 107-ELF / 973-test, section 106)
CUEL_W89_ELF="$BIN_DIR/gs_coreutils_elim_w89.elf"
assert_bin "cuelw89_pass" "$CUEL_W89_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2473" "$CUEL_W89_ELF" 2473 6 6 2 0 8 0 0 0 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2474" "$CUEL_W89_ELF" 2474 5 7 2 0 8 0 0 0 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2475" "$CUEL_W89_ELF" 2475 5 6 3 0 8 0 0 0 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2476" "$CUEL_W89_ELF" 2476 5 6 2 1 8 0 0 0 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2477" "$CUEL_W89_ELF" 2477 5 6 2 0 7 0 0 0 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2478" "$CUEL_W89_ELF" 2478 5 6 2 0 8 1 0 0 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2479" "$CUEL_W89_ELF" 2479 5 6 2 0 8 0 0 1 0 0 0 0 107 964 0 0
assert_bin "cuelw89_2480" "$CUEL_W89_ELF" 2480 5 6 2 0 8 0 0 0 0 0 0 0 106 964 0 0

# 107. gs_coreutils_elim_w90.elf (16q: 9 tests, 0 + 2481..2488; 108-ELF / 982-test, section 107)
CUEL_W90_ELF="$BIN_DIR/gs_coreutils_elim_w90.elf"
assert_bin "cuelw90_pass" "$CUEL_W90_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2481" "$CUEL_W90_ELF" 2481 6 6 2 0 8 0 0 0 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2482" "$CUEL_W90_ELF" 2482 5 7 2 0 8 0 0 0 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2483" "$CUEL_W90_ELF" 2483 5 6 3 0 8 0 0 0 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2484" "$CUEL_W90_ELF" 2484 5 6 2 1 8 0 0 0 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2485" "$CUEL_W90_ELF" 2485 5 6 2 0 7 0 0 0 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2486" "$CUEL_W90_ELF" 2486 5 6 2 0 8 1 0 0 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2487" "$CUEL_W90_ELF" 2487 5 6 2 0 8 0 0 1 0 0 0 0 108 973 0 0
assert_bin "cuelw90_2488" "$CUEL_W90_ELF" 2488 5 6 2 0 8 0 0 0 0 0 0 0 107 973 0 0

# 108. gs_coreutils_elim_w91.elf (16q: 9 tests, 0 + 2489..2496; 109-ELF / 991-test, section 108)
CUEL_W91_ELF="$BIN_DIR/gs_coreutils_elim_w91.elf"
assert_bin "cuelw91_pass" "$CUEL_W91_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2489" "$CUEL_W91_ELF" 2489 6 6 2 0 8 0 0 0 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2490" "$CUEL_W91_ELF" 2490 5 7 2 0 8 0 0 0 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2491" "$CUEL_W91_ELF" 2491 5 6 3 0 8 0 0 0 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2492" "$CUEL_W91_ELF" 2492 5 6 2 1 8 0 0 0 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2493" "$CUEL_W91_ELF" 2493 5 6 2 0 7 0 0 0 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2494" "$CUEL_W91_ELF" 2494 5 6 2 0 8 1 0 0 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2495" "$CUEL_W91_ELF" 2495 5 6 2 0 8 0 0 1 0 0 0 0 109 982 0 0
assert_bin "cuelw91_2496" "$CUEL_W91_ELF" 2496 5 6 2 0 8 0 0 0 0 0 0 0 108 982 0 0

# 109. gs_coreutils_elim_w92.elf (16q: 9 tests, 0 + 2497..2504; 110-ELF / 1000-test MILESTONE, section 109)
CUEL_W92_ELF="$BIN_DIR/gs_coreutils_elim_w92.elf"
assert_bin "cuelw92_pass" "$CUEL_W92_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2497" "$CUEL_W92_ELF" 2497 6 6 2 0 8 0 0 0 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2498" "$CUEL_W92_ELF" 2498 5 7 2 0 8 0 0 0 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2499" "$CUEL_W92_ELF" 2499 5 6 3 0 8 0 0 0 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2500" "$CUEL_W92_ELF" 2500 5 6 2 1 8 0 0 0 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2501" "$CUEL_W92_ELF" 2501 5 6 2 0 7 0 0 0 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2502" "$CUEL_W92_ELF" 2502 5 6 2 0 8 1 0 0 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2503" "$CUEL_W92_ELF" 2503 5 6 2 0 8 0 0 1 0 0 0 0 110 991 0 0
assert_bin "cuelw92_2504" "$CUEL_W92_ELF" 2504 5 6 2 0 8 0 0 0 0 0 0 0 109 991 0 0

# 110. gs_coreutils_elim_w93.elf (16q: 9 tests, 0 + 2505..2512; 111-ELF / 1009-test, section 110)
CUEL_W93_ELF="$BIN_DIR/gs_coreutils_elim_w93.elf"
assert_bin "cuelw93_pass" "$CUEL_W93_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2505" "$CUEL_W93_ELF" 2505 6 6 2 0 8 0 0 0 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2506" "$CUEL_W93_ELF" 2506 5 7 2 0 8 0 0 0 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2507" "$CUEL_W93_ELF" 2507 5 6 3 0 8 0 0 0 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2508" "$CUEL_W93_ELF" 2508 5 6 2 1 8 0 0 0 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2509" "$CUEL_W93_ELF" 2509 5 6 2 0 7 0 0 0 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2510" "$CUEL_W93_ELF" 2510 5 6 2 0 8 1 0 0 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2511" "$CUEL_W93_ELF" 2511 5 6 2 0 8 0 0 1 0 0 0 0 111 1000 0 0
assert_bin "cuelw93_2512" "$CUEL_W93_ELF" 2512 5 6 2 0 8 0 0 0 0 0 0 0 110 1000 0 0

# 111. gs_coreutils_elim_w94.elf (16q: 9 tests, 0 + 2513..2520; 112-ELF / 1018-test, section 111)
CUEL_W94_ELF="$BIN_DIR/gs_coreutils_elim_w94.elf"
assert_bin "cuelw94_pass" "$CUEL_W94_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2513" "$CUEL_W94_ELF" 2513 6 6 2 0 8 0 0 0 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2514" "$CUEL_W94_ELF" 2514 5 7 2 0 8 0 0 0 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2515" "$CUEL_W94_ELF" 2515 5 6 3 0 8 0 0 0 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2516" "$CUEL_W94_ELF" 2516 5 6 2 1 8 0 0 0 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2517" "$CUEL_W94_ELF" 2517 5 6 2 0 7 0 0 0 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2518" "$CUEL_W94_ELF" 2518 5 6 2 0 8 1 0 0 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2519" "$CUEL_W94_ELF" 2519 5 6 2 0 8 0 0 1 0 0 0 0 112 1009 0 0
assert_bin "cuelw94_2520" "$CUEL_W94_ELF" 2520 5 6 2 0 8 0 0 0 0 0 0 0 111 1009 0 0

# 112. gs_coreutils_elim_w95.elf (16q: 9 tests, 0 + 2521..2528; 113-ELF / 1027-test, section 112)
CUEL_W95_ELF="$BIN_DIR/gs_coreutils_elim_w95.elf"
assert_bin "cuelw95_pass" "$CUEL_W95_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2521" "$CUEL_W95_ELF" 2521 6 6 2 0 8 0 0 0 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2522" "$CUEL_W95_ELF" 2522 5 7 2 0 8 0 0 0 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2523" "$CUEL_W95_ELF" 2523 5 6 3 0 8 0 0 0 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2524" "$CUEL_W95_ELF" 2524 5 6 2 1 8 0 0 0 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2525" "$CUEL_W95_ELF" 2525 5 6 2 0 7 0 0 0 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2526" "$CUEL_W95_ELF" 2526 5 6 2 0 8 1 0 0 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2527" "$CUEL_W95_ELF" 2527 5 6 2 0 8 0 0 1 0 0 0 0 113 1018 0 0
assert_bin "cuelw95_2528" "$CUEL_W95_ELF" 2528 5 6 2 0 8 0 0 0 0 0 0 0 112 1018 0 0

# 113. gs_coreutils_elim_w96.elf (16q: 9 tests, 0 + 2529..2536; 114-ELF / 1036-test, section 113)
CUEL_W96_ELF="$BIN_DIR/gs_coreutils_elim_w96.elf"
assert_bin "cuelw96_pass" "$CUEL_W96_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2529" "$CUEL_W96_ELF" 2529 6 6 2 0 8 0 0 0 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2530" "$CUEL_W96_ELF" 2530 5 7 2 0 8 0 0 0 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2531" "$CUEL_W96_ELF" 2531 5 6 3 0 8 0 0 0 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2532" "$CUEL_W96_ELF" 2532 5 6 2 1 8 0 0 0 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2533" "$CUEL_W96_ELF" 2533 5 6 2 0 7 0 0 0 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2534" "$CUEL_W96_ELF" 2534 5 6 2 0 8 1 0 0 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2535" "$CUEL_W96_ELF" 2535 5 6 2 0 8 0 0 1 0 0 0 0 114 1027 0 0
assert_bin "cuelw96_2536" "$CUEL_W96_ELF" 2536 5 6 2 0 8 0 0 0 0 0 0 0 113 1027 0 0

# 114. gs_coreutils_elim_w97.elf (16q: 9 tests, 0 + 2537..2544; 115-ELF / 1045-test, section 114)
CUEL_W97_ELF="$BIN_DIR/gs_coreutils_elim_w97.elf"
assert_bin "cuelw97_pass" "$CUEL_W97_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2537" "$CUEL_W97_ELF" 2537 6 6 2 0 8 0 0 0 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2538" "$CUEL_W97_ELF" 2538 5 7 2 0 8 0 0 0 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2539" "$CUEL_W97_ELF" 2539 5 6 3 0 8 0 0 0 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2540" "$CUEL_W97_ELF" 2540 5 6 2 1 8 0 0 0 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2541" "$CUEL_W97_ELF" 2541 5 6 2 0 7 0 0 0 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2542" "$CUEL_W97_ELF" 2542 5 6 2 0 8 1 0 0 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2543" "$CUEL_W97_ELF" 2543 5 6 2 0 8 0 0 1 0 0 0 0 115 1036 0 0
assert_bin "cuelw97_2544" "$CUEL_W97_ELF" 2544 5 6 2 0 8 0 0 0 0 0 0 0 114 1036 0 0

# 115. gs_coreutils_elim_w98.elf (16q: 9 tests, 0 + 2545..2552; 116-ELF / 1054-test, section 115)
CUEL_W98_ELF="$BIN_DIR/gs_coreutils_elim_w98.elf"
assert_bin "cuelw98_pass" "$CUEL_W98_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2545" "$CUEL_W98_ELF" 2545 6 6 2 0 8 0 0 0 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2546" "$CUEL_W98_ELF" 2546 5 7 2 0 8 0 0 0 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2547" "$CUEL_W98_ELF" 2547 5 6 3 0 8 0 0 0 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2548" "$CUEL_W98_ELF" 2548 5 6 2 1 8 0 0 0 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2549" "$CUEL_W98_ELF" 2549 5 6 2 0 7 0 0 0 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2550" "$CUEL_W98_ELF" 2550 5 6 2 0 8 1 0 0 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2551" "$CUEL_W98_ELF" 2551 5 6 2 0 8 0 0 1 0 0 0 0 116 1045 0 0
assert_bin "cuelw98_2552" "$CUEL_W98_ELF" 2552 5 6 2 0 8 0 0 0 0 0 0 0 115 1045 0 0

# 116. gs_coreutils_elim_w99.elf (16q: 9 tests, 0 + 2553..2560; 117-ELF / 1063-test, section 116)
CUEL_W99_ELF="$BIN_DIR/gs_coreutils_elim_w99.elf"
assert_bin "cuelw99_pass" "$CUEL_W99_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2553" "$CUEL_W99_ELF" 2553 6 6 2 0 8 0 0 0 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2554" "$CUEL_W99_ELF" 2554 5 7 2 0 8 0 0 0 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2555" "$CUEL_W99_ELF" 2555 5 6 3 0 8 0 0 0 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2556" "$CUEL_W99_ELF" 2556 5 6 2 1 8 0 0 0 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2557" "$CUEL_W99_ELF" 2557 5 6 2 0 7 0 0 0 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2558" "$CUEL_W99_ELF" 2558 5 6 2 0 8 1 0 0 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2559" "$CUEL_W99_ELF" 2559 5 6 2 0 8 0 0 1 0 0 0 0 117 1054 0 0
assert_bin "cuelw99_2560" "$CUEL_W99_ELF" 2560 5 6 2 0 8 0 0 0 0 0 0 0 116 1054 0 0

# 117. gs_coreutils_elim_w100.elf (16q: 9 tests, 0 + 2561..2568; 118-ELF / 1072-test, section 117)
CUEL_W100_ELF="$BIN_DIR/gs_coreutils_elim_w100.elf"
assert_bin "cuelw100_pass" "$CUEL_W100_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2561" "$CUEL_W100_ELF" 2561 6 6 2 0 8 0 0 0 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2562" "$CUEL_W100_ELF" 2562 5 7 2 0 8 0 0 0 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2563" "$CUEL_W100_ELF" 2563 5 6 3 0 8 0 0 0 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2564" "$CUEL_W100_ELF" 2564 5 6 2 1 8 0 0 0 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2565" "$CUEL_W100_ELF" 2565 5 6 2 0 7 0 0 0 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2566" "$CUEL_W100_ELF" 2566 5 6 2 0 8 1 0 0 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2567" "$CUEL_W100_ELF" 2567 5 6 2 0 8 0 0 1 0 0 0 0 118 1063 0 0
assert_bin "cuelw100_2568" "$CUEL_W100_ELF" 2568 5 6 2 0 8 0 0 0 0 0 0 0 117 1063 0 0

# 118. gs_coreutils_elim_w101.elf (16q: 9 tests, 0 + 2569..2576; 119-ELF / 1081-test, section 118)
CUEL_W101_ELF="$BIN_DIR/gs_coreutils_elim_w101.elf"
assert_bin "cuelw101_pass" "$CUEL_W101_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2569" "$CUEL_W101_ELF" 2569 6 6 2 0 8 0 0 0 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2570" "$CUEL_W101_ELF" 2570 5 7 2 0 8 0 0 0 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2571" "$CUEL_W101_ELF" 2571 5 6 3 0 8 0 0 0 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2572" "$CUEL_W101_ELF" 2572 5 6 2 1 8 0 0 0 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2573" "$CUEL_W101_ELF" 2573 5 6 2 0 7 0 0 0 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2574" "$CUEL_W101_ELF" 2574 5 6 2 0 8 1 0 0 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2575" "$CUEL_W101_ELF" 2575 5 6 2 0 8 0 0 1 0 0 0 0 119 1072 0 0
assert_bin "cuelw101_2576" "$CUEL_W101_ELF" 2576 5 6 2 0 8 0 0 0 0 0 0 0 118 1072 0 0

# 119. gs_coreutils_elim_w102.elf (16q: 9 tests, 0 + 2577..2584; 120-ELF / 1090-test, section 119)
CUEL_W102_ELF="$BIN_DIR/gs_coreutils_elim_w102.elf"
assert_bin "cuelw102_pass" "$CUEL_W102_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2577" "$CUEL_W102_ELF" 2577 6 6 2 0 8 0 0 0 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2578" "$CUEL_W102_ELF" 2578 5 7 2 0 8 0 0 0 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2579" "$CUEL_W102_ELF" 2579 5 6 3 0 8 0 0 0 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2580" "$CUEL_W102_ELF" 2580 5 6 2 1 8 0 0 0 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2581" "$CUEL_W102_ELF" 2581 5 6 2 0 7 0 0 0 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2582" "$CUEL_W102_ELF" 2582 5 6 2 0 8 1 0 0 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2583" "$CUEL_W102_ELF" 2583 5 6 2 0 8 0 0 1 0 0 0 0 120 1081 0 0
assert_bin "cuelw102_2584" "$CUEL_W102_ELF" 2584 5 6 2 0 8 0 0 0 0 0 0 0 119 1081 0 0

# 120. gs_coreutils_elim_w103.elf (16q: 9 tests, 0 + 2585..2592; 121-ELF / 1099-test, section 120)
CUEL_W103_ELF="$BIN_DIR/gs_coreutils_elim_w103.elf"
assert_bin "cuelw103_pass" "$CUEL_W103_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2585" "$CUEL_W103_ELF" 2585 6 6 2 0 8 0 0 0 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2586" "$CUEL_W103_ELF" 2586 5 7 2 0 8 0 0 0 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2587" "$CUEL_W103_ELF" 2587 5 6 3 0 8 0 0 0 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2588" "$CUEL_W103_ELF" 2588 5 6 2 1 8 0 0 0 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2589" "$CUEL_W103_ELF" 2589 5 6 2 0 7 0 0 0 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2590" "$CUEL_W103_ELF" 2590 5 6 2 0 8 1 0 0 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2591" "$CUEL_W103_ELF" 2591 5 6 2 0 8 0 0 1 0 0 0 0 121 1090 0 0
assert_bin "cuelw103_2592" "$CUEL_W103_ELF" 2592 5 6 2 0 8 0 0 0 0 0 0 0 120 1090 0 0

# 121. gs_coreutils_elim_w104.elf (16q: 9 tests, 0 + 2593..2600; 122-ELF / 1108-test, section 121)
CUEL_W104_ELF="$BIN_DIR/gs_coreutils_elim_w104.elf"
assert_bin "cuelw104_pass" "$CUEL_W104_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2593" "$CUEL_W104_ELF" 2593 6 6 2 0 8 0 0 0 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2594" "$CUEL_W104_ELF" 2594 5 7 2 0 8 0 0 0 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2595" "$CUEL_W104_ELF" 2595 5 6 3 0 8 0 0 0 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2596" "$CUEL_W104_ELF" 2596 5 6 2 1 8 0 0 0 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2597" "$CUEL_W104_ELF" 2597 5 6 2 0 7 0 0 0 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2598" "$CUEL_W104_ELF" 2598 5 6 2 0 8 1 0 0 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2599" "$CUEL_W104_ELF" 2599 5 6 2 0 8 0 0 1 0 0 0 0 122 1099 0 0
assert_bin "cuelw104_2600" "$CUEL_W104_ELF" 2600 5 6 2 0 8 0 0 0 0 0 0 0 121 1099 0 0

# 122. gs_coreutils_elim_w105.elf (16q: 9 tests, 0 + 2601..2608; 123-ELF / 1117-test, section 122)
CUEL_W105_ELF="$BIN_DIR/gs_coreutils_elim_w105.elf"
assert_bin "cuelw105_pass" "$CUEL_W105_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2601" "$CUEL_W105_ELF" 2601 6 6 2 0 8 0 0 0 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2602" "$CUEL_W105_ELF" 2602 5 7 2 0 8 0 0 0 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2603" "$CUEL_W105_ELF" 2603 5 6 3 0 8 0 0 0 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2604" "$CUEL_W105_ELF" 2604 5 6 2 1 8 0 0 0 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2605" "$CUEL_W105_ELF" 2605 5 6 2 0 7 0 0 0 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2606" "$CUEL_W105_ELF" 2606 5 6 2 0 8 1 0 0 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2607" "$CUEL_W105_ELF" 2607 5 6 2 0 8 0 0 1 0 0 0 0 123 1108 0 0
assert_bin "cuelw105_2608" "$CUEL_W105_ELF" 2608 5 6 2 0 8 0 0 0 0 0 0 0 122 1108 0 0

# 123. gs_coreutils_elim_w106.elf (16q: 9 tests, 0 + 2609..2616; 124-ELF / 1126-test, section 123)
CUEL_W106_ELF="$BIN_DIR/gs_coreutils_elim_w106.elf"
assert_bin "cuelw106_pass" "$CUEL_W106_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2609" "$CUEL_W106_ELF" 2609 6 6 2 0 8 0 0 0 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2610" "$CUEL_W106_ELF" 2610 5 7 2 0 8 0 0 0 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2611" "$CUEL_W106_ELF" 2611 5 6 3 0 8 0 0 0 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2612" "$CUEL_W106_ELF" 2612 5 6 2 1 8 0 0 0 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2613" "$CUEL_W106_ELF" 2613 5 6 2 0 7 0 0 0 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2614" "$CUEL_W106_ELF" 2614 5 6 2 0 8 1 0 0 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2615" "$CUEL_W106_ELF" 2615 5 6 2 0 8 0 0 1 0 0 0 0 124 1117 0 0
assert_bin "cuelw106_2616" "$CUEL_W106_ELF" 2616 5 6 2 0 8 0 0 0 0 0 0 0 123 1117 0 0

# 124. gs_coreutils_elim_w107.elf (16q: 9 tests, 0 + 2617..2624; 125-ELF / 1135-test, section 124)
CUEL_W107_ELF="$BIN_DIR/gs_coreutils_elim_w107.elf"
assert_bin "cuelw107_pass" "$CUEL_W107_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2617" "$CUEL_W107_ELF" 2617 6 6 2 0 8 0 0 0 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2618" "$CUEL_W107_ELF" 2618 5 7 2 0 8 0 0 0 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2619" "$CUEL_W107_ELF" 2619 5 6 3 0 8 0 0 0 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2620" "$CUEL_W107_ELF" 2620 5 6 2 1 8 0 0 0 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2621" "$CUEL_W107_ELF" 2621 5 6 2 0 7 0 0 0 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2622" "$CUEL_W107_ELF" 2622 5 6 2 0 8 1 0 0 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2623" "$CUEL_W107_ELF" 2623 5 6 2 0 8 0 0 1 0 0 0 0 125 1126 0 0
assert_bin "cuelw107_2624" "$CUEL_W107_ELF" 2624 5 6 2 0 8 0 0 0 0 0 0 0 124 1126 0 0

# 125. gs_coreutils_elim_w108.elf (16q: 9 tests, 0 + 2625..2632; 126-ELF / 1144-test, section 125)
CUEL_W108_ELF="$BIN_DIR/gs_coreutils_elim_w108.elf"
assert_bin "cuelw108_pass" "$CUEL_W108_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2625" "$CUEL_W108_ELF" 2625 6 6 2 0 8 0 0 0 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2626" "$CUEL_W108_ELF" 2626 5 7 2 0 8 0 0 0 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2627" "$CUEL_W108_ELF" 2627 5 6 3 0 8 0 0 0 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2628" "$CUEL_W108_ELF" 2628 5 6 2 1 8 0 0 0 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2629" "$CUEL_W108_ELF" 2629 5 6 2 0 7 0 0 0 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2630" "$CUEL_W108_ELF" 2630 5 6 2 0 8 1 0 0 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2631" "$CUEL_W108_ELF" 2631 5 6 2 0 8 0 0 1 0 0 0 0 126 1135 0 0
assert_bin "cuelw108_2632" "$CUEL_W108_ELF" 2632 5 6 2 0 8 0 0 0 0 0 0 0 125 1135 0 0

# 126. gs_coreutils_elim_w109.elf (16q: 9 tests, 0 + 2633..2640; 127-ELF / 1153-test, section 126)
CUEL_W109_ELF="$BIN_DIR/gs_coreutils_elim_w109.elf"
assert_bin "cuelw109_pass" "$CUEL_W109_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2633" "$CUEL_W109_ELF" 2633 6 6 2 0 8 0 0 0 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2634" "$CUEL_W109_ELF" 2634 5 7 2 0 8 0 0 0 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2635" "$CUEL_W109_ELF" 2635 5 6 3 0 8 0 0 0 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2636" "$CUEL_W109_ELF" 2636 5 6 2 1 8 0 0 0 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2637" "$CUEL_W109_ELF" 2637 5 6 2 0 7 0 0 0 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2638" "$CUEL_W109_ELF" 2638 5 6 2 0 8 1 0 0 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2639" "$CUEL_W109_ELF" 2639 5 6 2 0 8 0 0 1 0 0 0 0 127 1144 0 0
assert_bin "cuelw109_2640" "$CUEL_W109_ELF" 2640 5 6 2 0 8 0 0 0 0 0 0 0 126 1144 0 0

# 127. gs_coreutils_elim_w110.elf (16q: 9 tests, 0 + 2641..2648; 128-ELF / 1162-test, section 127)
CUEL_W110_ELF="$BIN_DIR/gs_coreutils_elim_w110.elf"
assert_bin "cuelw110_pass" "$CUEL_W110_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2641" "$CUEL_W110_ELF" 2641 6 6 2 0 8 0 0 0 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2642" "$CUEL_W110_ELF" 2642 5 7 2 0 8 0 0 0 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2643" "$CUEL_W110_ELF" 2643 5 6 3 0 8 0 0 0 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2644" "$CUEL_W110_ELF" 2644 5 6 2 1 8 0 0 0 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2645" "$CUEL_W110_ELF" 2645 5 6 2 0 7 0 0 0 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2646" "$CUEL_W110_ELF" 2646 5 6 2 0 8 1 0 0 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2647" "$CUEL_W110_ELF" 2647 5 6 2 0 8 0 0 1 0 0 0 0 128 1153 0 0
assert_bin "cuelw110_2648" "$CUEL_W110_ELF" 2648 5 6 2 0 8 0 0 0 0 0 0 0 127 1153 0 0

# 128. gs_coreutils_elim_w111.elf (16q: 9 tests, 0 + 2649..2656; 129-ELF / 1171-test, section 128)
CUEL_W111_ELF="$BIN_DIR/gs_coreutils_elim_w111.elf"
assert_bin "cuelw111_pass" "$CUEL_W111_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2649" "$CUEL_W111_ELF" 2649 6 6 2 0 8 0 0 0 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2650" "$CUEL_W111_ELF" 2650 5 7 2 0 8 0 0 0 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2651" "$CUEL_W111_ELF" 2651 5 6 3 0 8 0 0 0 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2652" "$CUEL_W111_ELF" 2652 5 6 2 1 8 0 0 0 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2653" "$CUEL_W111_ELF" 2653 5 6 2 0 7 0 0 0 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2654" "$CUEL_W111_ELF" 2654 5 6 2 0 8 1 0 0 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2655" "$CUEL_W111_ELF" 2655 5 6 2 0 8 0 0 1 0 0 0 0 129 1162 0 0
assert_bin "cuelw111_2656" "$CUEL_W111_ELF" 2656 5 6 2 0 8 0 0 0 0 0 0 0 128 1162 0 0

# 129. gs_coreutils_elim_w112.elf (16q: 9 tests, 0 + 2657..2664; 130-ELF / 1180-test, section 129)
CUEL_W112_ELF="$BIN_DIR/gs_coreutils_elim_w112.elf"
assert_bin "cuelw112_pass" "$CUEL_W112_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2657" "$CUEL_W112_ELF" 2657 6 6 2 0 8 0 0 0 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2658" "$CUEL_W112_ELF" 2658 5 7 2 0 8 0 0 0 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2659" "$CUEL_W112_ELF" 2659 5 6 3 0 8 0 0 0 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2660" "$CUEL_W112_ELF" 2660 5 6 2 1 8 0 0 0 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2661" "$CUEL_W112_ELF" 2661 5 6 2 0 7 0 0 0 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2662" "$CUEL_W112_ELF" 2662 5 6 2 0 8 1 0 0 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2663" "$CUEL_W112_ELF" 2663 5 6 2 0 8 0 0 1 0 0 0 0 130 1171 0 0
assert_bin "cuelw112_2664" "$CUEL_W112_ELF" 2664 5 6 2 0 8 0 0 0 0 0 0 0 129 1171 0 0

# 130. gs_coreutils_elim_w113.elf (16q: 9 tests, 0 + 2665..2672; 131-ELF / 1189-test, section 130)
CUEL_W113_ELF="$BIN_DIR/gs_coreutils_elim_w113.elf"
assert_bin "cuelw113_pass" "$CUEL_W113_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2665" "$CUEL_W113_ELF" 2665 6 6 2 0 8 0 0 0 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2666" "$CUEL_W113_ELF" 2666 5 7 2 0 8 0 0 0 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2667" "$CUEL_W113_ELF" 2667 5 6 3 0 8 0 0 0 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2668" "$CUEL_W113_ELF" 2668 5 6 2 1 8 0 0 0 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2669" "$CUEL_W113_ELF" 2669 5 6 2 0 7 0 0 0 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2670" "$CUEL_W113_ELF" 2670 5 6 2 0 8 1 0 0 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2671" "$CUEL_W113_ELF" 2671 5 6 2 0 8 0 0 1 0 0 0 0 131 1180 0 0
assert_bin "cuelw113_2672" "$CUEL_W113_ELF" 2672 5 6 2 0 8 0 0 0 0 0 0 0 130 1180 0 0

# 131. gs_coreutils_elim_w114.elf (16q: 9 tests, 0 + 2673..2680; 132-ELF / 1198-test, section 131)
CUEL_W114_ELF="$BIN_DIR/gs_coreutils_elim_w114.elf"
assert_bin "cuelw114_pass" "$CUEL_W114_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2673" "$CUEL_W114_ELF" 2673 6 6 2 0 8 0 0 0 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2674" "$CUEL_W114_ELF" 2674 5 7 2 0 8 0 0 0 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2675" "$CUEL_W114_ELF" 2675 5 6 3 0 8 0 0 0 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2676" "$CUEL_W114_ELF" 2676 5 6 2 1 8 0 0 0 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2677" "$CUEL_W114_ELF" 2677 5 6 2 0 7 0 0 0 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2678" "$CUEL_W114_ELF" 2678 5 6 2 0 8 1 0 0 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2679" "$CUEL_W114_ELF" 2679 5 6 2 0 8 0 0 1 0 0 0 0 132 1189 0 0
assert_bin "cuelw114_2680" "$CUEL_W114_ELF" 2680 5 6 2 0 8 0 0 0 0 0 0 0 131 1189 0 0

# 132. gs_coreutils_elim_w115.elf (16q: 9 tests, 0 + 2681..2688; 133-ELF / 1207-test, section 132)
CUEL_W115_ELF="$BIN_DIR/gs_coreutils_elim_w115.elf"
assert_bin "cuelw115_pass" "$CUEL_W115_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2681" "$CUEL_W115_ELF" 2681 6 6 2 0 8 0 0 0 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2682" "$CUEL_W115_ELF" 2682 5 7 2 0 8 0 0 0 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2683" "$CUEL_W115_ELF" 2683 5 6 3 0 8 0 0 0 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2684" "$CUEL_W115_ELF" 2684 5 6 2 1 8 0 0 0 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2685" "$CUEL_W115_ELF" 2685 5 6 2 0 7 0 0 0 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2686" "$CUEL_W115_ELF" 2686 5 6 2 0 8 1 0 0 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2687" "$CUEL_W115_ELF" 2687 5 6 2 0 8 0 0 1 0 0 0 0 133 1198 0 0
assert_bin "cuelw115_2688" "$CUEL_W115_ELF" 2688 5 6 2 0 8 0 0 0 0 0 0 0 132 1198 0 0

# 133. gs_coreutils_elim_w116.elf (16q: 9 tests, 0 + 2689..2696; 134-ELF / 1216-test, section 133)
CUEL_W116_ELF="$BIN_DIR/gs_coreutils_elim_w116.elf"
assert_bin "cuelw116_pass" "$CUEL_W116_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2689" "$CUEL_W116_ELF" 2689 6 6 2 0 8 0 0 0 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2690" "$CUEL_W116_ELF" 2690 5 7 2 0 8 0 0 0 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2691" "$CUEL_W116_ELF" 2691 5 6 3 0 8 0 0 0 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2692" "$CUEL_W116_ELF" 2692 5 6 2 1 8 0 0 0 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2693" "$CUEL_W116_ELF" 2693 5 6 2 0 7 0 0 0 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2694" "$CUEL_W116_ELF" 2694 5 6 2 0 8 1 0 0 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2695" "$CUEL_W116_ELF" 2695 5 6 2 0 8 0 0 1 0 0 0 0 134 1207 0 0
assert_bin "cuelw116_2696" "$CUEL_W116_ELF" 2696 5 6 2 0 8 0 0 0 0 0 0 0 133 1207 0 0

# 134. gs_coreutils_elim_w117.elf (16q: 9 tests, 0 + 2697..2704; 135-ELF / 1225-test, section 134)
CUEL_W117_ELF="$BIN_DIR/gs_coreutils_elim_w117.elf"
assert_bin "cuelw117_pass" "$CUEL_W117_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2697" "$CUEL_W117_ELF" 2697 6 6 2 0 8 0 0 0 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2698" "$CUEL_W117_ELF" 2698 5 7 2 0 8 0 0 0 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2699" "$CUEL_W117_ELF" 2699 5 6 3 0 8 0 0 0 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2700" "$CUEL_W117_ELF" 2700 5 6 2 1 8 0 0 0 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2701" "$CUEL_W117_ELF" 2701 5 6 2 0 7 0 0 0 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2702" "$CUEL_W117_ELF" 2702 5 6 2 0 8 1 0 0 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2703" "$CUEL_W117_ELF" 2703 5 6 2 0 8 0 0 1 0 0 0 0 135 1216 0 0
assert_bin "cuelw117_2704" "$CUEL_W117_ELF" 2704 5 6 2 0 8 0 0 0 0 0 0 0 134 1216 0 0

# 135. gs_coreutils_elim_w118.elf (16q: 9 tests, 0 + 2705..2712; 136-ELF / 1234-test, section 135)
CUEL_W118_ELF="$BIN_DIR/gs_coreutils_elim_w118.elf"
assert_bin "cuelw118_pass" "$CUEL_W118_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2705" "$CUEL_W118_ELF" 2705 6 6 2 0 8 0 0 0 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2706" "$CUEL_W118_ELF" 2706 5 7 2 0 8 0 0 0 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2707" "$CUEL_W118_ELF" 2707 5 6 3 0 8 0 0 0 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2708" "$CUEL_W118_ELF" 2708 5 6 2 1 8 0 0 0 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2709" "$CUEL_W118_ELF" 2709 5 6 2 0 7 0 0 0 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2710" "$CUEL_W118_ELF" 2710 5 6 2 0 8 1 0 0 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2711" "$CUEL_W118_ELF" 2711 5 6 2 0 8 0 0 1 0 0 0 0 136 1225 0 0
assert_bin "cuelw118_2712" "$CUEL_W118_ELF" 2712 5 6 2 0 8 0 0 0 0 0 0 0 135 1225 0 0

# 136. gs_coreutils_elim_w119.elf (16q: 9 tests, 0 + 2713..2720; 137-ELF / 1243-test, section 136)
CUEL_W119_ELF="$BIN_DIR/gs_coreutils_elim_w119.elf"
assert_bin "cuelw119_pass" "$CUEL_W119_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2713" "$CUEL_W119_ELF" 2713 6 6 2 0 8 0 0 0 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2714" "$CUEL_W119_ELF" 2714 5 7 2 0 8 0 0 0 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2715" "$CUEL_W119_ELF" 2715 5 6 3 0 8 0 0 0 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2716" "$CUEL_W119_ELF" 2716 5 6 2 1 8 0 0 0 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2717" "$CUEL_W119_ELF" 2717 5 6 2 0 7 0 0 0 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2718" "$CUEL_W119_ELF" 2718 5 6 2 0 8 1 0 0 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2719" "$CUEL_W119_ELF" 2719 5 6 2 0 8 0 0 1 0 0 0 0 137 1234 0 0
assert_bin "cuelw119_2720" "$CUEL_W119_ELF" 2720 5 6 2 0 8 0 0 0 0 0 0 0 136 1234 0 0

# 137. gs_coreutils_elim_w120.elf (16q: 9 tests, 0 + 2721..2728; 138-ELF / 1252-test, section 137)
CUEL_W120_ELF="$BIN_DIR/gs_coreutils_elim_w120.elf"
assert_bin "cuelw120_pass" "$CUEL_W120_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2721" "$CUEL_W120_ELF" 2721 6 6 2 0 8 0 0 0 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2722" "$CUEL_W120_ELF" 2722 5 7 2 0 8 0 0 0 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2723" "$CUEL_W120_ELF" 2723 5 6 3 0 8 0 0 0 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2724" "$CUEL_W120_ELF" 2724 5 6 2 1 8 0 0 0 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2725" "$CUEL_W120_ELF" 2725 5 6 2 0 7 0 0 0 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2726" "$CUEL_W120_ELF" 2726 5 6 2 0 8 1 0 0 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2727" "$CUEL_W120_ELF" 2727 5 6 2 0 8 0 0 1 0 0 0 0 138 1243 0 0
assert_bin "cuelw120_2728" "$CUEL_W120_ELF" 2728 5 6 2 0 8 0 0 0 0 0 0 0 137 1243 0 0

# 138. gs_coreutils_elim_w121.elf (16q: 9 tests, 0 + 2729..2736; 139-ELF / 1261-test, section 138)
CUEL_W121_ELF="$BIN_DIR/gs_coreutils_elim_w121.elf"
assert_bin "cuelw121_pass" "$CUEL_W121_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2729" "$CUEL_W121_ELF" 2729 6 6 2 0 8 0 0 0 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2730" "$CUEL_W121_ELF" 2730 5 7 2 0 8 0 0 0 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2731" "$CUEL_W121_ELF" 2731 5 6 3 0 8 0 0 0 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2732" "$CUEL_W121_ELF" 2732 5 6 2 1 8 0 0 0 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2733" "$CUEL_W121_ELF" 2733 5 6 2 0 7 0 0 0 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2734" "$CUEL_W121_ELF" 2734 5 6 2 0 8 1 0 0 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2735" "$CUEL_W121_ELF" 2735 5 6 2 0 8 0 0 1 0 0 0 0 139 1252 0 0
assert_bin "cuelw121_2736" "$CUEL_W121_ELF" 2736 5 6 2 0 8 0 0 0 0 0 0 0 138 1252 0 0

# 139. gs_coreutils_elim_w122.elf (16q: 9 tests, 0 + 2737..2744; 140-ELF / 1270-test, section 139)
CUEL_W122_ELF="$BIN_DIR/gs_coreutils_elim_w122.elf"
assert_bin "cuelw122_pass" "$CUEL_W122_ELF" 0    5 6 2 0 8 0 0 0 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2737" "$CUEL_W122_ELF" 2737 6 6 2 0 8 0 0 0 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2738" "$CUEL_W122_ELF" 2738 5 7 2 0 8 0 0 0 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2739" "$CUEL_W122_ELF" 2739 5 6 3 0 8 0 0 0 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2740" "$CUEL_W122_ELF" 2740 5 6 2 1 8 0 0 0 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2741" "$CUEL_W122_ELF" 2741 5 6 2 0 7 0 0 0 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2742" "$CUEL_W122_ELF" 2742 5 6 2 0 8 1 0 0 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2743" "$CUEL_W122_ELF" 2743 5 6 2 0 8 0 0 1 0 0 0 0 140 1261 0 0
assert_bin "cuelw122_2744" "$CUEL_W122_ELF" 2744 5 6 2 0 8 0 0 0 0 0 0 0 139 1261 0 0

printf 'GS_NATIVE_SELF_TEST=%s/%s_PASS (fail=%s)\n' "$PASS" "$((PASS + FAIL))" "$FAIL"
[ "$FAIL" = "0" ] || exit 1
