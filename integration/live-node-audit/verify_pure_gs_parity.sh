#!/bin/sh
# Pure-GS parity gate for the 3 closed integration/ directories (C-FREEZE: zero C):
#   integration/live-node-audit/gs_live_node_audit_gs.elf
#   integration/test-mjs-core-gate/gs_test_mjs_diff_vectors_gs.elf
#   integration/native-regex-zero-libc/gs_regex_cli_gs.elf
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

pack_i64_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 18446744073709551616
    for (i = 0; i < 8; i++) { b = v % 256; printf "%c", b; v = (v - b) / 256 }
  }'
}

pack_i32_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 4294967296
    for (i = 0; i < 4; i++) { b = v % 256; printf "%c", b; v = (v - b) / 256 }
  }'
}

TMPD="$(mktemp -d /tmp/sw_gs_parity.XXXXXX)"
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

str_bytes() {
  printf '%s' "$1" | od -An -tu1 | tr '\n' ' ' | awk '{$1=$1; print}'
}

PASS=0
chk() {
  _label="$1"; _nb="$2"; _elf="$3"; _exp="$4"; shift 4
  _got="$(run_elf_n "$_nb" "$_elf" "$@")"
  if [ "$_got" != "$_exp" ]; then
    echo "FAIL $_label got=[$_got] expect=[$_exp]" >&2
    exit 1
  fi
  PASS=$((PASS + 1))
}

LNA="./integration/live-node-audit/gs_live_node_audit_gs.elf"
DV="./integration/test-mjs-core-gate/gs_test_mjs_diff_vectors_gs.elf"
RX="./integration/native-regex-zero-libc/gs_regex_cli_gs.elf"

for e in "$LNA" "$DV" "$RX"; do
  [ -x "$e" ] || { echo "FAIL missing $e" >&2; exit 1; }
  _interp="$(readelf -l "$e" 2>/dev/null | grep -c 'INTERP' || true)"
  _dyn="$(readelf -l "$e" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _needed="$(readelf -d "$e" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$_interp" -ne 0 ] || [ "$_dyn" -ne 0 ] || [ "$_needed" -ne 0 ]; then
    echo "FAIL zero_libc $e interp=$_interp dyn=$_dyn needed=$_needed" >&2
    exit 1
  fi
done

# 1. gs_live_node_audit_gs.elf
chk "lna_selftest"  8 "$LNA" "0 1"                  0
chk "lna_summary"  28 "$LNA" "0 3094 1327 0 0 296 15" 1
chk "lna_audit_ok"  8 "$LNA" "0 1"                  2 0 0 296 15
chk "lna_drift_pkg" 8 "$LNA" "1 0"                  2 1 0 296 15
chk "lna_drift_rt"  8 "$LNA" "1 0"                  2 0 0 296 14
chk "lna_bad_mode"  8 "$LNA" "2 -1"                 9

# 2. gs_test_mjs_diff_vectors_gs.elf
chk "dv_selftest"   8 "$DV"  "0 10"                 0
# "foo" -> "Zm9v" (90 109 57 118)
chk "dv_b64_foo"   24 "$DV"  "0 4 90 109 57 118"    1 102 111 111 3
# "f" -> "Zg==" (90 103 61 61)
chk "dv_b64_f"     24 "$DV"  "0 4 90 103 61 61"     1 102 0 0 1
chk "dv_b64_empty"  8 "$DV"  "0 0"                  1 0 0 0 0
chk "dv_b64_oob"    8 "$DV"  "1 0"                  1 0 0 0 4
chk "dv_ct_eq"      8 "$DV"  "0 1"                  2 3 1 2 3 1 2 3
chk "dv_ct_neq"     8 "$DV"  "1 0"                  2 3 1 2 3 1 2 4
chk "dv_leap_2024"  8 "$DV"  "0 1"                  3 2024
chk "dv_leap_1900"  8 "$DV"  "0 0"                  3 1900
chk "dv_leap_2000"  8 "$DV"  "0 1"                  3 2000
chk "dv_bad_mode"   8 "$DV"  "2 -1"                 9

# 3. gs_regex_cli_gs.elf
# fullmatch "a.c" vs "abc"
chk "rx_full_ok"    8 "$RX"  "0 0"                  0 3 3 $(str_bytes "a.c") $(str_bytes "abc")
chk "rx_full_fail"  8 "$RX"  "1 -1"                 0 3 4 $(str_bytes "a.c") $(str_bytes "abcd")
# search "b.d" in "xxbydzz" -> pos 2
chk "rx_srch_ok"    8 "$RX"  "0 2"                  1 3 7 $(str_bytes "b.d") $(str_bytes "xxbydzz")
chk "rx_srch_none"  8 "$RX"  "1 -1"                 1 3 5 $(str_bytes "xyz") $(str_bytes "abcde")
chk "rx_bad_args"   8 "$RX"  "2 -1"                 9 1 1 97 97

echo "PASS checks=$PASS/$PASS elfs=3/3 zero_libc=true"
