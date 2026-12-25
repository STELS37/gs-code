#!/bin/sh
# Pure-GS parity gate for the 6 replaced native-checkers validator cores (C-FREEZE: zero C).
# Exercises native_{bench_ratio,compat_manifest,formula_wire,integration_guard,linear,tap_evidence}_checker_gs.elf
# under `env -i PATH=""` and checks zero-libc ELF64 invariants + deterministic contract parity.
set -eu
cd "$(dirname "$0")"

pack_i64_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 18446744073709551616
    for (i = 0; i < 8; i++) {
      b = v % 256; printf "%c", b; v = (v - b) / 256
    }
  }'
}

pack_i32_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 4294967296
    for (i = 0; i < 4; i++) {
      b = v % 256; printf "%c", b; v = (v - b) / 256
    }
  }'
}

TMPD="$(mktemp -d /tmp/nc_gs_parity.XXXXXX)"
trap 'rm -rf "$TMPD"' EXIT

run_elf_n() {
  _nbytes="$1"; _elf="$2"; shift 2
  _cnt=0
  {
    pack_i64_le 64
    for _v in "$@"; do
      pack_i32_le "$_v"
      _cnt=$((_cnt + 1))
    done
    while [ "$_cnt" -lt 64 ]; do
      pack_i32_le 0
      _cnt=$((_cnt + 1))
    done
  } | env -i PATH="" "$_elf" > "$TMPD/out.bin"
  od -An -N "$_nbytes" -t d4 "$TMPD/out.bin" | tr '\n' ' ' | awk '{$1=$1; print}'
}

PASS=0
chk2() {
  _label="$1"; _elf="$2"; _exp="$3"; shift 3
  _got="$(run_elf_n 8 "$_elf" "$@")"
  if [ "$_got" != "$_exp" ]; then
    echo "FAIL $_label got=[$_got] expect=[$_exp]" >&2
    exit 1
  fi
  PASS=$((PASS + 1))
}

chk3() {
  _label="$1"; _elf="$2"; _exp="$3"; shift 3
  _got="$(run_elf_n 12 "$_elf" "$@")"
  if [ "$_got" != "$_exp" ]; then
    echo "FAIL $_label got=[$_got] expect=[$_exp]" >&2
    exit 1
  fi
  PASS=$((PASS + 1))
}

chk6() {
  _label="$1"; _elf="$2"; _exp="$3"; shift 3
  _got="$(run_elf_n 24 "$_elf" "$@")"
  if [ "$_got" != "$_exp" ]; then
    echo "FAIL $_label got=[$_got] expect=[$_exp]" >&2
    exit 1
  fi
  PASS=$((PASS + 1))
}

str_bytes() {
  printf '%s' "$1" | od -An -tu1 | tr '\n' ' ' | awk '{$1=$1; print}'
}

# 0. Zero-libc ELF64 invariants
ELFS="native_bench_ratio_checker_gs.elf native_compat_manifest_checker_gs.elf native_formula_wire_checker_gs.elf native_integration_guard_checker_gs.elf native_linear_checker_gs.elf native_tap_evidence_checker_gs.elf"
ELF_CNT=0
for e in $ELFS; do
  [ -x "./$e" ] || { echo "FAIL missing $e" >&2; exit 1; }
  _interp="$(readelf -l "./$e" 2>/dev/null | grep -c 'INTERP' || true)"
  _dyn="$(readelf -l "./$e" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _needed="$(readelf -d "./$e" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$_interp" -ne 0 ] || [ "$_dyn" -ne 0 ] || [ "$_needed" -ne 0 ]; then
    echo "FAIL zero_libc $e interp=$_interp dyn=$_dyn needed=$_needed" >&2
    exit 1
  fi
  ELF_CNT=$((ELF_CNT + 1))
done

# 1. native_bench_ratio_checker_gs.elf
BR="./native_bench_ratio_checker_gs.elf"
chk2 "br_pass_exact"   "$BR" "0 1000" 0 100 100 1000
chk2 "br_pass_under"   "$BR" "0 750"  0 3 4 1000
chk2 "br_fail_over"    "$BR" "1 1200" 0 12 10 1000
chk2 "br_bad_den"      "$BR" "2 -1"   0 10 0 1000
chk2 "br_bad_num"      "$BR" "2 -1"   0 -1 10 1000
chk2 "br_parse_ok"     "$BR" "0 12345" 1 5 49 50 51 52 53
chk2 "br_parse_bad"    "$BR" "1 0"    1 3 49 97 51
chk2 "br_parse_empty"  "$BR" "1 0"    1 0
chk2 "br_bad_mode"     "$BR" "2 -1"   9

# 2. native_compat_manifest_checker_gs.elf
CM="./native_compat_manifest_checker_gs.elf"
# "/a/b" (47 97 47 98) exact
chk2 "cm_exact"        "$CM" "0 1" 0 4 4 47 97 47 98 47 97 47 98
# "/a/b/" vs "/a/b" exact after trailing slash trim
chk2 "cm_exact_trim"   "$CM" "0 1" 0 5 4 47 97 47 98 47 47 97 47 98
# "/a/b/c" under "/a/b"
chk2 "cm_under"        "$CM" "0 2" 0 6 4 47 97 47 98 47 99 47 97 47 98
# "/a/bc" NOT under "/a/b"
chk2 "cm_prefix_deny"  "$CM" "1 0" 0 5 4 47 97 47 98 99 47 97 47 98
# escape count: a"b\c -> 2
chk2 "cm_esc_2"        "$CM" "0 2" 1 5 97 34 98 92 99
chk2 "cm_esc_0"        "$CM" "0 0" 1 3 97 98 99
chk2 "cm_bad_mode"     "$CM" "2 -1" 7

# 3. native_formula_wire_checker_gs.elf
FW="./native_formula_wire_checker_gs.elf"
# ver=1 w=2 n=2 e=1 b=1 root=1 k=1 c=1 t=1 mr=1 bud=100 rsv=0
# exp_words = 12 + 4*2 + 1 + 1*3 + 4*1 + 4*1 = 32 -> blen = 128
chk3 "fw_ok"           "$FW" "0 0 32" 1 2 2 1 1 1 1 1 1 1 100 0 128
chk3 "fw_bad_align"    "$FW" "1 1 0"  1 2 2 1 1 1 1 1 1 1 100 0 129
chk3 "fw_bad_ver"      "$FW" "1 2 0"  2 2 2 1 1 1 1 1 1 1 100 0 128
chk3 "fw_bad_root"     "$FW" "1 2 0"  1 2 2 1 1 0 1 1 1 1 100 0 128
chk3 "fw_bad_len"      "$FW" "1 3 32" 1 2 2 1 1 1 1 1 1 1 100 0 132

# 4. native_integration_guard_checker_gs.elf
IG="./native_integration_guard_checker_gs.elf"
# "a/b.gs" -> safe
chk2 "ig_rel_ok"       "$IG" "0 1" 0 6 $(str_bytes "a/b.gs")
# "/abs" -> denied
chk2 "ig_abs_deny"     "$IG" "1 0" 0 4 $(str_bytes "/abs")
# "a/../b" -> denied
chk2 "ig_dotdot_deny"  "$IG" "1 0" 0 6 $(str_bytes "a/../b")
# "a//b" -> denied
chk2 "ig_dblslash"     "$IG" "1 0" 0 4 $(str_bytes "a//b")
# "a/./b" -> denied
chk2 "ig_dot_deny"     "$IG" "1 0" 0 5 $(str_bytes "a/./b")
# NONE token
chk2 "ig_none_ok"      "$IG" "0 1" 1 4 $(str_bytes "NONE")
chk2 "ig_none_bad"     "$IG" "1 0" 1 4 $(str_bytes "none")
# lower hex
chk2 "ig_hex_ok"       "$IG" "0 1" 2 8 $(str_bytes "0123abcd")
chk2 "ig_hex_upper"    "$IG" "1 0" 2 4 $(str_bytes "01AB")
chk2 "ig_hex_badchar"  "$IG" "1 0" 2 4 $(str_bytes "01ag")
chk2 "ig_bad_mode"     "$IG" "2 -1" 5

# 5. native_linear_checker_gs.elf
LC="./native_linear_checker_gs.elf"
chk6 "lc_laws"         "$LC" "0 4 1 1 1 1" 0
chk2 "lc_fdiv_pos"     "$LC" "0 3" 1 7 2
chk2 "lc_fdiv_neg"     "$LC" "0 -4" 1 -7 2
chk2 "lc_fdiv_zero"    "$LC" "1 0" 1 7 0
chk2 "lc_range_ok"     "$LC" "0 1" 2 42
chk2 "lc_range_bad"    "$LC" "1 0" 2 2147483648
chk2 "lc_bad_mode"     "$LC" "2 -1" 8

# 6. native_tap_evidence_checker_gs.elf
TE="./native_tap_evidence_checker_gs.elf"
chk2 "te_dur_ok"       "$TE" "0 1" 0 19 $(str_bytes "# duration_ms 12.34")
chk2 "te_dur_bad"      "$TE" "1 0" 0 19 $(str_bytes "# duration_ms 12x34")
chk2 "te_notok_ok"     "$TE" "0 1" 1 14 $(str_bytes "not ok 1 - bad")
chk2 "te_notok_bad"    "$TE" "1 0" 1 10 $(str_bytes "ok 1 - yay")
chk2 "te_counts_ok"    "$TE" "0 1" 2 5 0 0 0 0 5 0
chk2 "te_counts_skip"  "$TE" "1 0" 2 5 0 1 0 0 5 0
chk2 "te_counts_mism"  "$TE" "1 0" 2 4 0 0 0 0 5 0
chk2 "te_bad_mode"     "$TE" "2 -1" 9

echo "PASS checks=$PASS/$PASS elfs=$ELF_CNT/6 zero_libc=true"
