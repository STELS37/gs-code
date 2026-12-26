#!/bin/sh
# Pure-GS parity gate for the 5 replaced integration/native-* pure-logic cores (C-FREEZE: zero C):
#   native-app/zero-libc/native_app_visual_assess_gs.elf
#   native-app/zero-libc/native_app_keyed_order_gs.elf
#   native-dns-zero-libc/native_dns_contract_gate_gs.elf
#   native-storage-zero-libc/native_storage_contract_gate_gs.elf
#   native-json/zero-libc/gs_json_runtime_codec_gs.elf
set -eu
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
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

TMPD="$(mktemp -d /tmp/ns_gs_parity.XXXXXX)"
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

# 0. Zero-libc ELF64 invariants
VA="./integration/native-app/zero-libc/native_app_visual_assess_gs.elf"
KO="./integration/native-app/zero-libc/native_app_keyed_order_gs.elf"
DN="./integration/native-dns-zero-libc/native_dns_contract_gate_gs.elf"
ST="./integration/native-storage-zero-libc/native_storage_contract_gate_gs.elf"
JC="./integration/native-json/zero-libc/gs_json_runtime_codec_gs.elf"
RL="./integration/native-app/zero-libc/native_app_runtime_logic_gs.elf"
MI="./integration/native-app/zero-libc/native_app_model_invariants_gs.elf"

for e in "$VA" "$KO" "$DN" "$ST" "$JC" "$RL" "$MI"; do
  [ -x "$e" ] || { echo "FAIL missing $e" >&2; exit 1; }
  _interp="$(readelf -l "$e" 2>/dev/null | grep -c 'INTERP' || true)"
  _dyn="$(readelf -l "$e" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _needed="$(readelf -d "$e" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$_interp" -ne 0 ] || [ "$_dyn" -ne 0 ] || [ "$_needed" -ne 0 ]; then
    echo "FAIL zero_libc $e interp=$_interp dyn=$_dyn needed=$_needed" >&2
    exit 1
  fi
done

# 1. native_app_visual_assess_gs.elf
chk "va_round_half"    8 "$VA" "0 32"   0 1 2
chk "va_round_neg"     8 "$VA" "0 -32"  0 -1 2
chk "va_round_bad_den" 8 "$VA" "1 0"    0 1 0
chk "va_clip_overflow" 8 "$VA" "0 1"    1 0 0 500 40 320 600
chk "va_clip_fit"      8 "$VA" "0 0"    1 12 16 296 40 320 600
chk "va_clip_bad_dim"  8 "$VA" "1 0"    1 0 0 -1 40 320 600
chk "va_ovl_full"      8 "$VA" "0 5"    2 0 0 200 60 0 0 200 60
chk "va_ovl_clear"     8 "$VA" "0 0"    2 0 0 200 60 220 0 200 60
chk "va_cases_5of5"    8 "$VA" "0 5"    3
chk "va_bad_mode"      8 "$VA" "2 -1"   9

# 2. native_app_keyed_order_gs.elf
chk "ko_dedup_ok"      8 "$KO" "0 3"         0 5 10 20 10 30 20
chk "ko_dedup_empty"   8 "$KO" "0 0"         0 0
chk "ko_dedup_oob"     8 "$KO" "1 0"         0 17
chk "ko_diff_mixed"   16 "$KO" "0 1 2 2"     1 4 4 10 20 20 30 40 20 40 50 60
chk "ko_diff_same"    16 "$KO" "0 2 0 0"     1 2 2 1 2 2 1
chk "ko_bad_mode"      8 "$KO" "2 -1"        9

# 3. native_dns_contract_gate_gs.elf
# Valid query for "a.b" (id=0x1234 flags=0x0100 qd=1 an=0 ns=0 ar=0; 1 'a' 1 'b' 0 qtype=1 qclass=1) = 23 bytes
chk "dn_valid_q"      28 "$DN" "0 0 0 0 0 1 0" 23 18 52 1 0 0 1 0 0 0 0 0 0 1 97 1 98 0 0 1 0 1
# Short packet (10 bytes)
chk "dn_short"         8 "$DN" "1 1"           10 0 0 0 0 0 0 0 0 0 0
# Valid header-only response qd=0 an=2 flags=0x8180 (qr=1, opcode=0, rcode=0)
chk "dn_hdr_only"     28 "$DN" "0 0 1 0 0 0 2" 12 1 2 129 128 0 0 0 2 0 0 0 0
# Bad label (unterminated / truncated)
chk "dn_bad_label"     8 "$DN" "1 2"           16 0 1 0 0 0 1 0 0 0 0 0 0 10 97 98 99
# Compression pointer loop rejected (0xC0 0x0C)
chk "dn_ptr_reject"    8 "$DN" "1 2"           18 0 1 0 0 0 1 0 0 0 0 0 0 192 12 0 1 0 1

# 4. native_storage_contract_gate_gs.elf
# Valid empty GSRP page: magic="GSRP"(80,82,83,71) ver=1 rc=0 plen=0 cap=64 flags=0 crc=0
chk "st_empty_ok"     16 "$ST" "0 0 0 0"       24 80 82 83 71 1 0 0 0 0 0 0 0 64 0 0 0 0 0 0 0 0 0 0 0
# Valid 1-row GSRP page: row_id=10, vlen=2, rsv=0, val="hi"(104,105) => plen=10, total=34
chk "st_1row_ok"      16 "$ST" "0 0 1 10"      34 80 82 83 71 1 0 1 0 10 0 0 0 64 0 0 0 0 0 0 0 0 0 0 0 10 0 0 0 2 0 0 0 104 105
# Bad magic
chk "st_bad_magic"     8 "$ST" "1 2"           24 88 82 83 71 1 0 0 0 0 0 0 0 64 0 0 0 0 0 0 0 0 0 0 0
# Bad version
chk "st_bad_ver"       8 "$ST" "1 3"           24 80 82 83 71 2 0 0 0 0 0 0 0 64 0 0 0 0 0 0 0 0 0 0 0
# Bad capacity (< total)
chk "st_bad_cap"       8 "$ST" "1 5"           24 80 82 83 71 1 0 0 0 0 0 0 0 16 0 0 0 0 0 0 0 0 0 0 0
# Bad flags (!=0)
chk "st_bad_flags"     8 "$ST" "1 6"           24 80 82 83 71 1 0 0 0 0 0 0 0 64 0 0 0 1 0 0 0 0 0 0 0
# Non-increasing row_id (row1=10, row2=10)
chk "st_dup_rid"       8 "$ST" "1 7"           40 80 82 83 71 1 0 2 0 16 0 0 0 64 0 0 0 0 0 0 0 0 0 0 0 10 0 0 0 0 0 0 0 10 0 0 0 0 0 0 0

# 5. gs_json_runtime_codec_gs.elf
chk "jc_obj_ok"       12 "$JC" "0 0 2"         11 $(str_bytes '{"a":[1,2]}')
chk "jc_esc_ok"       12 "$JC" "0 0 1"         10 $(str_bytes '{"a":"\""}')
chk "jc_unbal_close"   8 "$JC" "1 2"           1 $(str_bytes '}')
chk "jc_unbal_open"    8 "$JC" "1 2"           2 $(str_bytes '{[')
chk "jc_unterm_str"    8 "$JC" "1 3"           4 $(str_bytes '"abc')
chk "jc_bad_esc"       8 "$JC" "1 3"           4 $(str_bytes '"\x"')
chk "jc_empty"         8 "$JC" "1 1"           0

# 6. native_app_runtime_logic_gs.elf (viewport, chromium, visual-observation, visual-revision)
chk "rl_vp_top"       20 "$RL" "0 0 8 8 1048576"   0 100000 0 480 220 2
chk "rl_vp_mid"       20 "$RL" "0 98 106 8 1048576" 0 100000 22000 480 220 2
chk "rl_vp_bad"        8 "$RL" "1 0"               0 10 0 0 220 2
chk "rl_seek_ok"       8 "$RL" "0 1"               1 99999 100000
chk "rl_seek_oob"      8 "$RL" "0 0"               1 100000 100000
chk "rl_rebase_seg20" 12 "$RL" "0 20971520 28480"  2 21000000 1048576
chk "rl_port_ok"       8 "$RL" "0 1"               3 9222
chk "rl_port_bad"      8 "$RL" "0 0"               3 65536
chk "rl_retry_cap"     8 "$RL" "0 1000"            4 6 50 1000
chk "rl_vo_def"        8 "$RL" "0 1"               5 50 40 100 400
chk "rl_vo_clip"       8 "$RL" "0 1"               6 10 500 0 320 1
chk "rl_vr_ok"         8 "$RL" "0 1"               7 0 35 4
chk "rl_vr_bad_w"      8 "$RL" "0 0"               7 0 1001 4
chk "rl_selftest"      8 "$RL" "0 10"              8
chk "rl_bad_mode"      8 "$RL" "2 -1"              99

# 7. native_app_model_invariants_gs.elf (desktop.mjs, desktop.py, keyed.mjs, browser.mjs)
chk "mi_ledger_ok"    16 "$MI" "0 117000 83000 200000" 0 120000 80000 3000 0
chk "mi_ledger_frz"   16 "$MI" "1 120000 80000 200000" 0 120000 80000 3000 1
chk "mi_ledger_insuf" 16 "$MI" "3 120000 80000 200000" 0 120000 80000 130000 0
chk "mi_vector_ok"     8 "$MI" "0 1"                   1 100 1
chk "mi_affine_bad"    8 "$MI" "0 0"                   2 130 120 0
chk "mi_material_ok"   8 "$MI" "0 1"                   3 999 40 160
chk "mi_curve_bad"     8 "$MI" "0 0"                   4 180 20 256
chk "mi_path_ok"       8 "$MI" "0 1"                   5 180 128 8
chk "mi_rev_step"      8 "$MI" "0 1"                   6 2 3
chk "mi_reopen_ok"     8 "$MI" "0 1"                   7 3 3 117000 117000
chk "mi_selftest"      8 "$MI" "0 10"                  8
chk "mi_bad_mode"      8 "$MI" "2 -1"                  99

echo "PASS checks=$PASS/$PASS elfs=7/7 zero_libc=true"
