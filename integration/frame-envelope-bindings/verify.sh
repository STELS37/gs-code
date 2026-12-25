#!/bin/sh
# Pure-GS Pillar 4 E2E verification script (zero C, zero Python, zero Node).
# Exercises both compiled zero-libc ELF64 binaries under `env -i PATH=""`.
set -eu
cd "$(dirname "$0")"

if [ -f SHA256SUMS ]; then
  sha256sum -c SHA256SUMS
fi

pack_i64_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 18446744073709551616
    for (i = 0; i < 8; i++) {
      b = v % 256
      printf "%c", b
      v = (v - b) / 256
    }
  }'
}

pack_i32_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 4294967296
    for (i = 0; i < 4; i++) {
      b = v % 256
      printf "%c", b
      v = (v - b) / 256
    }
  }'
}

read_i64_le() {
  od -An -N8 -t d8 | tr -d ' \n\t'
}

read_i32_words() {
  # --region-result emits raw i32 LE words: [magic, status, out_len, csum, w4, w5, w6, w7]
  od -An -N32 -t d4 | tr '\n' ' ' | awk '{$1=$1; print}'
}

run_bindings_mode() {
  _mode="$1"
  _expect="$2"
  _label="$3"
  _got="$(
    {
      pack_i64_le 16
      pack_i64_le "$_mode"
      _i=0
      while [ "$_i" -lt 16 ]; do
        pack_i32_le 0
        _i=$((_i + 1))
      done
    } | env -i PATH="" ./frame_envelope_bindings_e2e.elf | read_i64_le
  )"
  if [ "$_got" != "$_expect" ]; then
    echo "FAIL bindings $_label mode=$_mode got=$_got expect=$_expect" >&2
    exit 1
  fi
  echo "PASS bindings $_label mode=$_mode rc=$_got"
}

# Req payload: [10, 20, 30, 40] (len=4)
# fabi_slice_checksum([10,20,30,40], 0, 4):
#   init=17
#   i=0: 17 + 10*3 + 1 = 48
#   i=1: 48 + 20*4 + 2 = 130
#   i=2: 130 + 30*5 + 3 = 283
#   i=3: 283 + 40*6 + 4 = 527
# fenv_expected_tag = 131 + pid*17 + role*29 + gcap*7 + nonce*13 + op*19 + 527
# With pid=42, role=2, gcap=7, nonce=9:
#   131 + 714 + 58 + 49 + 117 + op*19 + 527 = 1596 + op*19
run_dispatch_case() {
  _label="$1"
  _magic="$2"
  _ver="$3"
  _op="$4"
  _rlen="$5"
  _alen="$6"
  _rcap="$7"
  _nonce="$8"
  _deadline="$9"
  shift 9
  _pid="$1"
  _role="$2"
  _gcap="$3"
  _now="$4"
  _tag="$5"
  _expect_status="$6"
  _expect_outlen="$7"
  _expect_w4="$8"
  _expect_w5="$9"

  _req_send="$_rlen"
  [ "$_req_send" -gt 4 ] && _req_send=4

  _words="$(
    {
      pack_i64_le 16
      pack_i64_le 8
      pack_i64_le "$_req_send"
      pack_i64_le 5
      # resp (16 zeros)
      _i=0
      while [ "$_i" -lt 16 ]; do
        pack_i32_le 0
        _i=$((_i + 1))
      done
      # hdr (8 words)
      pack_i32_le "$_magic"
      pack_i32_le "$_ver"
      pack_i32_le "$_op"
      pack_i32_le "$_rlen"
      pack_i32_le "$_alen"
      pack_i32_le "$_rcap"
      pack_i32_le "$_nonce"
      pack_i32_le "$_deadline"
      # req words (10,20,30,40)
      _i=0
      while [ "$_i" -lt "$_req_send" ]; do
        pack_i32_le $(( (_i + 1) * 10 ))
        _i=$((_i + 1))
      done
      # auth (5 words)
      pack_i32_le "$_pid"
      pack_i32_le "$_role"
      pack_i32_le "$_gcap"
      pack_i32_le "$_now"
      pack_i32_le "$_tag"
    } | env -i PATH="" ./frame_envelope_dispatch.elf | read_i32_words
  )"
  set -- $_words
  _m="$1"; _st="$2"; _ol="$3"; _cs="$4"; _w4="$5"; _w5="$6"; _w6="$7"; _w7="$8"
  if [ "$_m" != "1196639540" ] || [ "$_st" != "$_expect_status" ] || [ "$_ol" != "$_expect_outlen" ]; then
    echo "FAIL dispatch $_label got=[$_words] expect_status=$_expect_status expect_outlen=$_expect_outlen" >&2
    exit 1
  fi
  if [ "$_expect_status" = "0" ]; then
    if [ "$_w4" != "$_expect_w4" ] || [ "$_w5" != "$_expect_w5" ]; then
      echo "FAIL dispatch $_label payload got=[$_words] expect_w4=$_expect_w4 expect_w5=$_expect_w5" >&2
      exit 1
    fi
  fi
  echo "PASS dispatch $_label status=$_st out_len=$_ol csum=$_cs w4=$_w4 w5=$_w5 w6=$_w6 w7=$_w7"
}

PASS_COUNT=0
run_bindings_mode 0 100 "pos_all_targets"; PASS_COUNT=$((PASS_COUNT + 1))
run_bindings_mode 1 11 "neg_http_json"; PASS_COUNT=$((PASS_COUNT + 1))
run_bindings_mode 2 12 "neg_unix_sock"; PASS_COUNT=$((PASS_COUNT + 1))
run_bindings_mode 3 13 "neg_c_ffi"; PASS_COUNT=$((PASS_COUNT + 1))
run_bindings_mode 4 14 "neg_wasm"; PASS_COUNT=$((PASS_COUNT + 1))
run_bindings_mode 5 15 "neg_sdesc_idl"; PASS_COUNT=$((PASS_COUNT + 1))

# Direct --region-result checks for fixed std/bindgen_emit_{http,ipc}.gs emitters
_hst="$({ pack_i64_le 16; _i=0; while [ "$_i" -lt 16 ]; do pack_i32_le 0; _i=$((_i + 1)); done; } | env -i PATH="" ./emit_http_status.elf | read_i32_words)"
if [ "$_hst" != "200 400 400 413 400 403 408 401" ]; then
  echo "FAIL emitter http_status_table got=[$_hst]" >&2; exit 1
fi
echo "PASS emitter http_status_table=[$_hst]"; PASS_COUNT=$((PASS_COUNT + 1))

_wl="$({ pack_i64_le 16; pack_i64_le 65536; _i=0; while [ "$_i" -lt 16 ]; do pack_i32_le 0; _i=$((_i + 1)); done; } | env -i PATH="" ./emit_wasm_layout.elf | od -An -N20 -t d4 | tr '\n' ' ' | awk '{$1=$1; print}')"
if [ "$_wl" != "0 256 320 576 640" ]; then
  echo "FAIL emitter wasm_layout got=[$_wl]" >&2; exit 1
fi
echo "PASS emitter wasm_layout_65536=[$_wl]"; PASS_COUNT=$((PASS_COUNT + 1))

_wl_bad="$({ pack_i64_le 16; pack_i64_le 65535; _i=0; while [ "$_i" -lt 16 ]; do pack_i32_le 0; _i=$((_i + 1)); done; } | env -i PATH="" ./emit_wasm_layout.elf | od -An -N8 -t d4 | tr '\n' ' ' | awk '{$1=$1; print}')"
if [ "$_wl_bad" != "-1 0" ]; then
  echo "FAIL emitter neg_wasm_layout got=[$_wl_bad]" >&2; exit 1
fi
echo "PASS emitter neg_wasm_layout_65535=[$_wl_bad]"; PASS_COUNT=$((PASS_COUNT + 1))

# Positive 4-region GSE4 dispatch round-trips
run_dispatch_case "op1_stats"     1196639540 1 1 4 5 3 9 200 42 2 7 100 1615 0 4 100 10; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "op2_weighted"  1196639540 1 2 4 5 3 9 200 42 2 7 100 1634 0 4 300 100; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "op3_split"     1196639540 1 3 4 5 3 9 200 42 2 7 100 1653 0 4 100 0; PASS_COUNT=$((PASS_COUNT + 1))

# All 7 fail-closed negative status codes (1..7)
run_dispatch_case "neg_bad_magic"   999999     1 1 4 5 3 9 200 42 2 7 100 1615 1 0 0 0; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "neg_bad_version" 1196639540 2 1 4 5 3 9 200 42 2 7 100 1615 2 0 0 0; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "neg_bounds"      1196639540 1 1 65 5 3 9 200 42 2 7 100 1615 3 0 0 0; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "neg_bad_opcode"  1196639540 1 9 4 5 3 9 200 42 2 7 100 1615 4 0 0 0; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "neg_cap_denied"  1196639540 1 1 4 5 8 9 200 42 2 3 100 1615 5 0 0 0; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "neg_expired"     1196639540 1 1 4 5 3 9 100 42 2 7 200 1615 6 0 0 0; PASS_COUNT=$((PASS_COUNT + 1))
run_dispatch_case "neg_auth_tag"    1196639540 1 1 4 5 3 9 200 42 2 7 100 9999 7 0 0 0; PASS_COUNT=$((PASS_COUNT + 1))

echo "FRAME_ENVELOPE_BINDINGS_E2E=PASS tests=$PASS_COUNT env=empty c_files=0"
