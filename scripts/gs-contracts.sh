#!/bin/sh
# Pure-POSIX Zero-Node Zero-Python Zero-Libc Contract Gates Runner
# Verifies SHA256SUMS and executes all 10 standalone zero-libc contract gates
# under selfhost-pure-gs/bin/gs_env_exec.elf (including crypto --selftest 18/18).
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"

PURE_DIR="$ROOT/selfhost-pure-gs"
GEN_DIR="$PURE_DIR/gen"
BIN_DIR="$PURE_DIR/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
OD_READ_ELF="$BIN_DIR/gs_od_read.elf"

sha256_file() {
  set -- $("$BIN_DIR/gs_sha256.elf" "$1")
  printf '%s\n' "$1"
}

file_size() {
  if [ -x "$BIN_DIR/gs_stat_size.elf" ]; then
    "$BIN_DIR/gs_stat_size.elf" "$1"
  else
    wc -c < "$1" | tr -d ' '
  fi
}

sum_sizes() {
  _total=0
  for _f in "$@"; do
    _sz=$(file_size "$_f")
    _total=$((_total + _sz))
  done
  printf '%s\n' "$_total"
}

pack_i64() { "$PACK_LE" u64 "$@"; }
unpack_i64() {
  set -- $("$OD_READ_ELF" i64)
  printf '%s' "$1"
}

verify_sha256sums() {
  _vs_dir="$1"
  _vs_file="$_vs_dir/SHA256SUMS"
  [ -f "$_vs_file" ] || return 1
  _vs_seen=0
  while IFS= read -r _vs_line || [ -n "$_vs_line" ]; do
    [ -n "$_vs_line" ] || continue
    case "$_vs_line" in '#'*) continue ;; esac
    _vs_exp=${_vs_line%% *}
    _vs_rest=${_vs_line#*" "}
    _vs_path=${_vs_rest# }
    _vs_path=${_vs_path#\*}
    [ -f "$_vs_dir/$_vs_path" ] || return 1
    _vs_got=$(sha256_file "$_vs_dir/$_vs_path")
    [ "$_vs_got" = "$_vs_exp" ] || return 1
    _vs_seen=$((_vs_seen + 1))
  done < "$_vs_file"
  [ "$_vs_seen" -gt 0 ]
}

for _req in "$ENV_EXEC" "$PACK_LE" "$OD_READ_ELF" "$BIN_DIR/gs_sha256.elf"; do
  if [ ! -x "$_req" ]; then
    echo "GS_NATIVE_CONTRACTS_ZERO_NODE=FAIL (missing $_req)"
    exit 1
  fi
done

S1_S5_CUR=$(sum_sizes \
  "$GEN_DIR/native-source-inventory-builder-linux.elf" \
  "$GEN_DIR/native-source-inventory-resolver-linux.elf" \
  "$GEN_DIR/native-record-projector-linux.elf" \
  "$GEN_DIR/native-record-emitter-linux.elf" \
  "$GEN_DIR/native-record-elf-linker-linux.elf")

NC_FAIL=0
NC_CHECKED=0
NC_RUN_FAIL=0

for _nc_dir in \
  integration/native-json-zero-libc \
  integration/native-json-zero-libc/stream \
  integration/native-http-wire-zero-libc \
  integration/native-extra-zero-libc/gate \
  integration/native-subsystems-zero-libc/gate \
  integration/native-dns-zero-libc \
  integration/native-storage-zero-libc \
  integration/native-http-ipv6-zero-libc \
  integration/native-verify-suite-zero-libc \
  integration/native-crypto-zero-libc; do
  if [ -f "$ROOT/$_nc_dir/SHA256SUMS" ]; then
    NC_CHECKED=$((NC_CHECKED + 1))
    if ! verify_sha256sums "$ROOT/$_nc_dir"; then
      echo "GS_NATIVE_CONTRACTS_SHA256_DIR=FAIL dir=$_nc_dir"
      NC_FAIL=$((NC_FAIL + 1))
    fi
  else
    echo "GS_NATIVE_CONTRACTS_SHA256_DIR=MISSING dir=$_nc_dir"
    NC_FAIL=$((NC_FAIL + 1))
  fi
done

if [ "$NC_CHECKED" -gt 0 ] && [ "$NC_FAIL" -eq 0 ]; then
  echo "GS_NATIVE_CONTRACTS_SHA256=PASS count=$NC_CHECKED"
else
  echo "GS_NATIVE_CONTRACTS_SHA256=FAIL fail=$NC_FAIL count=$NC_CHECKED"
fi

# 1. JSON Stream Gate
NC_JSON_STREAM="$ROOT/integration/native-json-zero-libc/stream/native_json_stream.elf"
if [ -x "$NC_JSON_STREAM" ]; then
  _njs_ok=1
  _njs_out=$(printf '{"ok":true,"n":42}' | "$ENV_EXEC" "$NC_JSON_STREAM" 2>/dev/null) || _njs_ok=0
  case "$_njs_out" in *'"ok":true'*) ;; *) _njs_ok=0 ;; esac
  _njs_nd=$(printf '{"id":1}\n\n  {"id":2,"arr":[true,false,null]}\n"str"\n' | "$ENV_EXEC" "$NC_JSON_STREAM" --ndjson 2>/dev/null) || _njs_ok=0
  case "$_njs_nd" in *'"lines":3'*) ;; *) _njs_ok=0 ;; esac
  if printf '{"bad":' | "$ENV_EXEC" "$NC_JSON_STREAM" >/dev/null 2>&1; then _njs_ok=0; fi
  if [ "$_njs_ok" -eq 1 ]; then
    echo "GS_NATIVE_JSON_STREAM_GATE=PASS"
  else
    echo "GS_NATIVE_JSON_STREAM_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_JSON_STREAM_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 2. Formula Wire Gate
NC_FORMULA_WIRE="$ROOT/integration/native-json-zero-libc/native_formula_wire_gate.elf"
if [ -x "$NC_FORMULA_WIRE" ]; then
  _nfw_ok=1
  _nfw_out=$(printf '\001\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\350\003\0\0\0\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\0\0\0\0' | "$ENV_EXEC" "$NC_FORMULA_WIRE" 2>/dev/null) || _nfw_ok=0
  case "$_nfw_out" in *'"ok":true'*'"words":16'*) ;; *) _nfw_ok=0 ;; esac
  if printf '\001\0\0\0' | "$ENV_EXEC" "$NC_FORMULA_WIRE" >/dev/null 2>&1; then _nfw_ok=0; fi
  if [ "$_nfw_ok" -eq 1 ]; then
    echo "GS_NATIVE_FORMULA_WIRE_GATE=PASS"
  else
    echo "GS_NATIVE_FORMULA_WIRE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_FORMULA_WIRE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 3. HTTP1 Wire Gate
NC_HTTP1_WIRE="$ROOT/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf"
if [ -x "$NC_HTTP1_WIRE" ]; then
  _nhw_ok=1
  _nhw_p=$(printf 'POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 2\r\n\r\nhi' | "$ENV_EXEC" "$NC_HTTP1_WIRE" parse-http1 2>/dev/null) || _nhw_ok=0
  case "$_nhw_p" in *'"status":"ok"'*'"body_b64url":"aGk"'*) ;; *) _nhw_ok=0 ;; esac
  _nhw_e=$(printf 'GS' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-encode 2>/dev/null) || _nhw_ok=0
  [ "$_nhw_e" = "R1M" ] || _nhw_ok=0
  _nhw_d=$(printf 'R1M' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-decode 2>/dev/null) || _nhw_ok=0
  [ "$_nhw_d" = "GS" ] || _nhw_ok=0
  if printf 'AB' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-decode >/dev/null 2>&1; then _nhw_ok=0; fi
  if [ "$_nhw_ok" -eq 1 ]; then
    echo "GS_NATIVE_HTTP1_WIRE_GATE=PASS"
  else
    echo "GS_NATIVE_HTTP1_WIRE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_HTTP1_WIRE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 4. Native Extra Suite Gate
NC_EXTRA_GATE="$ROOT/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf"
if [ -x "$NC_EXTRA_GATE" ]; then
  if "$ENV_EXEC" "$NC_EXTRA_GATE" --verify-all "$ROOT/integration/native-extra-zero-libc" >/dev/null 2>&1; then
    echo "GS_NATIVE_EXTRA_SUITE_GATE=PASS"
  else
    echo "GS_NATIVE_EXTRA_SUITE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_EXTRA_SUITE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 5. Native Subsystems Selftest
NC_SUB_GATE="$ROOT/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf"
if [ -x "$NC_SUB_GATE" ]; then
  if "$ENV_EXEC" "$NC_SUB_GATE" --selftest >/dev/null 2>&1; then
    echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=PASS"
  else
    echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 6. DNS Contract Gate
NC_DNS_GATE="$ROOT/integration/native-dns-zero-libc/native_dns_contract_gate.elf"
if [ -x "$NC_DNS_GATE" ]; then
  _ndns_ok=1
  _ndns_st=$("$ENV_EXEC" "$NC_DNS_GATE" --selftest 2>/dev/null) || _ndns_ok=0
  case "$_ndns_st" in *'"ok":true'*'"failed":0'*) ;; *) _ndns_ok=0 ;; esac
  _ndns_q=$(printf '\022\064\001\0\0\001\0\0\0\0\0\0\007example\003com\0\0\001\0\001' | "$ENV_EXEC" "$NC_DNS_GATE" 2>/dev/null) || _ndns_ok=0
  case "$_ndns_q" in *'"ok":true'*'"qd":1'*) ;; *) _ndns_ok=0 ;; esac
  if printf '\022\064\001\0' | "$ENV_EXEC" "$NC_DNS_GATE" >/dev/null 2>&1; then _ndns_ok=0; fi
  if [ "$_ndns_ok" -eq 1 ]; then
    echo "GS_NATIVE_DNS_CONTRACT_GATE=PASS"
  else
    echo "GS_NATIVE_DNS_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_DNS_CONTRACT_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 7. Storage Contract Gate
NC_STORAGE_GATE="$ROOT/integration/native-storage-zero-libc/native_storage_contract_gate.elf"
if [ -x "$NC_STORAGE_GATE" ]; then
  _nst_ok=1
  _nst_st=$("$ENV_EXEC" "$NC_STORAGE_GATE" --selftest 2>/dev/null) || _nst_ok=0
  case "$_nst_st" in *'"ok":true'*'"failed":0'*) ;; *) _nst_ok=0 ;; esac
  if printf 'GSRP\001\0\0\0\0\0\0\0\0\001\0\0\0\0\0\0\336\255\276\357' | "$ENV_EXEC" "$NC_STORAGE_GATE" >/dev/null 2>&1; then _nst_ok=0; fi
  if [ "$_nst_ok" -eq 1 ]; then
    echo "GS_NATIVE_STORAGE_CONTRACT_GATE=PASS"
  else
    echo "GS_NATIVE_STORAGE_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_STORAGE_CONTRACT_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 8. HTTP/IPv6/WebSocket Contract Gate
NC_HTTP6_GATE="$ROOT/integration/native-http-ipv6-zero-libc/gs_http_ipv6_ws_contract_gate.elf"
if [ -x "$NC_HTTP6_GATE" ]; then
  _nh6_ok=1
  _nh6_v4=$(pack_i64 2 16 256 8080 1 64 1 200 1 1 1 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_v4" = "0" ] || _nh6_ok=0
  _nh6_v6=$(pack_i64 10 28 256 8080 1 64 1 200 1 1 0 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_v6" = "0" ] || _nh6_ok=0
  _nh6_ws=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 24 1 1 128 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_ws" = "0" ] || _nh6_ok=0
  _nh6_e1=$(pack_i64 10 16 256 8080 1 64 1 200 1 1 1 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e1" = "1201" ] || _nh6_ok=0
  _nh6_e7=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 16 1 1 16 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e7" = "1207" ] || _nh6_ok=0
  _nh6_e8=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 24 7 1 16 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e8" = "1208" ] || _nh6_ok=0
  if [ "$_nh6_ok" -eq 1 ]; then
    echo "GS_NATIVE_HTTP_IPV6_WS_GATE=PASS"
  else
    echo "GS_NATIVE_HTTP_IPV6_WS_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_HTTP_IPV6_WS_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 9. Verify Suite Contract Gate
NC_VS_GATE="$ROOT/integration/native-verify-suite-zero-libc/gs_verify_suite_contract_gate.elf"
if [ -x "$NC_VS_GATE" ]; then
  _nvs_ok=1
  _nvs_p1=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p1" = "0" ] || _nvs_ok=0
  _nvs_p2=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 0 25 0 -10 0 100 0 4 10 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p2" = "0" ] || _nvs_ok=0
  _nvs_p3=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 -5 10 0 150 0 100 100 -3 7 10 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p3" = "0" ] || _nvs_ok=0
  _nvs_e1=$(pack_i64 4 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e1" = "1301" ] || _nvs_ok=0
  _nvs_e2=$(pack_i64 5 "$S1_S5_CUR" 1 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e2" = "1302" ] || _nvs_ok=0
  _nvs_e3=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 999 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e3" = "1303" ] || _nvs_ok=0
  _nvs_e8=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 0 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e8" = "1308" ] || _nvs_ok=0
  if [ "$_nvs_ok" -eq 1 ]; then
    echo "GS_NATIVE_VERIFY_SUITE_GATE=PASS"
  else
    echo "GS_NATIVE_VERIFY_SUITE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_VERIFY_SUITE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 10. Crypto Contract Gate (SP 800-38D AES-256-GCM / FIPS 180-4 SHA-256 / FIPS 202 SHA3-256 / PQ)
NC_CRYPTO_GATE="$ROOT/integration/native-crypto-zero-libc/native_crypto_contract_gate.elf"
if [ -x "$NC_CRYPTO_GATE" ]; then
  _ncry_ok=1
  _ncry_st=$("$ENV_EXEC" "$NC_CRYPTO_GATE" --selftest 2>/dev/null) || _ncry_ok=0
  case "$_ncry_st" in *'"ok":true'*'"passed":18'*'"failed":0'*) ;; *) _ncry_ok=0 ;; esac
  _ncry_s256=$(printf 'abc' | "$ENV_EXEC" "$NC_CRYPTO_GATE" --sha256 2>/dev/null) || _ncry_ok=0
  [ "$_ncry_s256" = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" ] || _ncry_ok=0
  _ncry_s3=$(printf 'abc' | "$ENV_EXEC" "$NC_CRYPTO_GATE" --sha3-256 2>/dev/null) || _ncry_ok=0
  [ "$_ncry_s3" = "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532" ] || _ncry_ok=0
  if "$ENV_EXEC" "$NC_CRYPTO_GATE" --invalid >/dev/null 2>&1; then _ncry_ok=0; fi
  if [ "$_ncry_ok" -eq 1 ]; then
    echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=PASS (selftest=18/18)"
  else
    echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

if [ "$NC_CHECKED" -gt 0 ] && [ "$NC_FAIL" -eq 0 ] && [ "$NC_RUN_FAIL" -eq 0 ]; then
  echo "GS_NATIVE_CONTRACTS_ZERO_NODE=PASS count=$NC_CHECKED"
  exit 0
fi

echo "GS_NATIVE_CONTRACTS_ZERO_NODE=FAIL sha_fail=$NC_FAIL run_fail=$NC_RUN_FAIL count=$NC_CHECKED"
exit 1
