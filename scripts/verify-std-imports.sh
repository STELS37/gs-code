#!/bin/sh
# Zero-libc smoke gate for canonical std/ contracts and transitive imports (Waves 1–5, 45/45).
# Verifies:
#   1. All paths listed in std/manifest.tsv exist on disk.
#   2. All 47/47 modules in std/manifest.tsv (incl. std/checksum & std/service-kit)
#      resolve via scripts/gs-build.sh in deterministic topological order.
#   3. A consumer importing all 45/45 modules compiles to zero-libc ELF64
#      (rc=0) and produces the exact expected i64 result.
#   4. Cycle detection rejects cyclic local imports with IMPORT_CYCLE.

set -eu

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
MANIFEST="$ROOT_DIR/std/manifest.tsv"
BUILD="$SCRIPT_DIR/gs-build.sh"
PACK="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="$ROOT_DIR/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_EXEC="$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-std-verify-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

# 1. Verify all manifest paths exist
MISSING=0
COUNT=0
while IFS="$(printf '\t')" read -r mod rel _rest; do
  case "$mod" in
    ""|\#*) continue ;;
  esac
  COUNT=$((COUNT + 1))
  if [ ! -f "$ROOT_DIR/$rel" ]; then
    echo "GS_STDLIB_IMPORTS_GATE=FAIL missing_path=$rel module=$mod" >&2
    MISSING=$((MISSING + 1))
  fi
done < "$MANIFEST"
[ "$MISSING" -eq 0 ] || exit 1

# 2. Build consumer importing ALL 45/45 canonical std/ modules (via direct + transitive edges)
cat > "$WORK/consumer.gs" << 'GSEOF'
import std/char-class
import std/tar
import std/hkdf
import std/uri
import std/cbor
import std/checksum
import std/fmt
import std/regex
import std/tls13
import std/os-fs
import std/sqlite-ro
import std/validate
import std/unicode-nfc
import std/json-integer
import std/json-query
import std/storage-rotate
import std/elf-http
import std/elf-websocket
import std/http-response
import std/http-server
import std/png
import std/png-decode
import std/raster-image
import std/service-kit
import std/dns
import std/net-address
import std/aes-gcm
import std/websocket
import std/postgres
import std/row-page
import std/scram
import std/x25519
import std/base64-url
import std/durable-queue
import std/sha256-protocol
import std/path
import std/keccak
import std/pbkdf2
import std/timezone
import std/ordered-page
import std/storage-ownership
import std/storage-tree
import std/policy-eval
import std/bits
import std/proc
import std/url
import std/csv
import std/hex
import std/time
import std/base64
import std/cli
import std/ip
import std/semver
import std/uuid
import std/kv
import std/glob
import std/ini
import std/crc32c
import std/varint
import std/toml_lite
import std/xml_tok
import std/hmac
import std/base32
import std/chacha20
import std/diff
import std/bloom
import std/msgpack
import std/sha512
import std/poly1305
import std/bencode

fn app_main(payload_bytes:int, codepoint:int) -> int =
  let min_obj = std_storage_min_object_bytes(payload_bytes) in
  let arena = std_json_arena_words(4) in
  let valid_cp = std_utf8_valid_scalar(codepoint) in
  let cap = std_http_descriptor_capacity(48) in
  let hex_a = std_json_hex(65) in
  let lo = std_http_lower(65) in
  let dns_w = std_dns_scratch_words(64) in
  let port_ok = std_net_is_port(443) in
  let sha_pad = std_sha256_padded_bytes(payload_bytes) in
  let gcm_len = std_gcm_sealed_bytes(payload_bytes) in
  let ws_w = std_ws_arena_words(128) in
  let pg_w = std_pg_arena_words(3) in
  let rp_cnt = std_row_page_count(257) in
  let scram_ok = std_scram_valid_phase(2) in
  let x_ok = std_x25519_valid_mode(1) in
  let b64_len = std_b64_encoded_len(payload_bytes, 0) in
  let dq_words = std_dq_table_words() in
  let sp_key = std_sha256p_key_start_word(32) in
  let p_even = std_path_even_crossing(0, std_path_crossing_sign(0, 10, 5)) in
  let k_row = std_keccak_row_start(12) in
  let pbk_w = std_pbkdf2_words(16, 16, 32) in
  let w_pad = std_wire_padded_words(payload_bytes) in
  let c_ok = std_compression_fits(2048) in
  let dt_leap = std_dt_is_leap_year(2024) in
  let tz_w = std_tz_width_bytes(4) in
  let op_idx = std_ordered_page_index(3, 10, 2) in
  let ow_rel = std_owner_can_release(2) in
  let avl_w = std_avl_arena_words(5) in
  let elf_sz = std_elf64_total_size(payload_bytes) in
  let uni_ok = std_unicode_is_bmp(codepoint) in
  let nfc_ok = std_nfc_is_hangul_syllable(44032) in
  let jint_ok = std_jint_fits_i64(18) in
  let jq_ok = std_jquery_valid_depth(4) in
  let srot_n = std_srot_next_segment(1, 3) in
  let eh_b = std_elf64_total_size(payload_bytes) in
  let es_b = std_elf_stream_buffer_bytes(2) in
  let ew_b = std_elf_ws_frame_bytes(payload_bytes) in
  let h1_ka = std_http1_is_keepalive(1, 0) in
  let hr_ok = std_http_resp_is_success(200) in
  let hs_ok = std_http_srv_valid_route_id(5) in
  let png_s = std_png_row_stride(16, 4) in
  let png_w = std_png_dec_workspace_words(64) in
  let rast_b = std_raster_buffer_bytes(4, 4) in
  let sk_ok = sk_http_gate(0, 1, 0, 0, 1024) in
  let cks = std_checksum_pair(1, 2) in
  let pe_ok = std_is_bool(1) + std_in_range(5, 0, 10) + std_role_ge(3, 2) + std_within_grace(10, 8, 4) + std_quorum_ok(2, 2) + std_bool_all3(1, 1, 1) in
  let bt_ok = std_bit_get(5, 0) + std_bit_extract(12, 2, 3) + std_bit_has_mask(7, 5) + std_bit_set_if(0, 4, 1) + std_bit_clear(7, 2) in
  let fmt_ok = std_fmt_hex_nibble(10) in
  let rx_ok = std_regex_max_states() in
  let tls_ok = std_tls13_record_hdr_bytes() in
  let osfs_ok = std_osfs_is_immutable(16) in
  let sq_ok = std_sqlite_btree_hdr_bytes(13) in
  let val_ok = std_val_is_sha256_len(64) in
  let proc_ok = std_sys_fork() in
  let url_ok = std_url_max_len() in
  let b64_std_len = std_base64_enc_len(payload_bytes, 1) in
  let cli_ok = std_cli_max_argc() in
  let csv_ok = std_csv_err_overflow() in
  let hex_ok = std_hex_enc_len(4) in
  let time_ok = std_time_is_valid_date(2026, 12, 25) in
  let ip_ok = std_ip_valid_v4(127, 0, 0, 1) in
  let semver_ok = std_semver_cmp_core(1, 2, 3, 1, 2, 2) in
  let uuid_ok = std_uuid_str_len() in
  let kv_ok = std_cc_is_ctrl(0) in
  let glob_ok = std_glob_is_meta(42) in
  let ini_ok = std_ini_is_comment(35) in
  let crc32c_ok = std_crc32c_step_bit(2) in
  let varint_ok = std_varint_max_bytes_u64() in
  let toml_ok = std_cc_is_key_char(65) in
  let xml_ok = std_xml_max_depth() in
  let hmac_ok = std_hmac_sha256_block_size() in
  let b32_ok = std_base32_enc_len(5) in
  let tar_ok = std_tar_block_size() in
  let hkdf_ok = std_hkdf_sha256_hash_len() in
  let uri_ok = std_uri_max_len() in
  let cbor_ok = std_cbor_major(64) in
  let cc20_ok = std_chacha20_key_len() in
  let diff_ok = std_diff_max_lines() in
  let bloom_ok = std_bloom_max_hashes() in
  let mpk_ok = std_msgpack_max_depth() in
  let s512_ok = std_sha512_digest_len() in
  let p1305_ok = std_poly1305_tag_len() in
  let benc_ok = std_bencode_max_depth() in
  min_obj + arena + valid_cp + cap + hex_a + lo +
  dns_w + port_ok + sha_pad + gcm_len + ws_w + pg_w +
  rp_cnt + scram_ok + x_ok + b64_len + dq_words + sp_key +
  p_even + k_row + pbk_w + w_pad + c_ok + dt_leap +
  tz_w + op_idx + ow_rel + avl_w + elf_sz + uni_ok +
  nfc_ok + jint_ok + jq_ok + srot_n + eh_b + es_b +
  ew_b + h1_ka + hr_ok + hs_ok + png_s + png_w +
  rast_b + sk_ok + cks + pe_ok + bt_ok + fmt_ok + rx_ok + tls_ok + osfs_ok + sq_ok + val_ok + proc_ok + url_ok + b64_std_len + cli_ok + csv_ok + hex_ok + time_ok + ip_ok + semver_ok + uuid_ok + kv_ok + glob_ok + ini_ok + crc32c_ok + varint_ok + toml_ok + xml_ok + hmac_ok + b32_ok + tar_ok + hkdf_ok + uri_ok + cbor_ok + cc20_ok + diff_ok + bloom_ok + mpk_ok + s512_ok + p1305_ok + benc_ok;
GSEOF

DEPS="$("$BUILD" --list-deps "$WORK/consumer.gs")"
DEP_COUNT="$(printf '%s\n' "$DEPS" | grep -c . || true)"

# 2b. Verify region-ABI stdlib modules (std/frame-envelope -> std/frame-abi) resolve topologically
cat > "$WORK/region_consumer.gs" << 'GSEOF'
import std/frame-envelope
fn region_probe(resp:region, hdr:region, req:region, auth:region) -> int =
  fenv_handle(resp, hdr, req, auth);
GSEOF
REGION_DEPS="$("$BUILD" --list-deps "$WORK/region_consumer.gs")"
REGION_DEP_COUNT="$(printf '%s\n' "$REGION_DEPS" | grep -c . || true)"
TOTAL_RESOLVED=$((DEP_COUNT + REGION_DEP_COUNT))
# 2b. Verify every remaining module in std/manifest.tsv resolves cleanly via --list-deps
ALL_IMPORTS="$WORK/all_manifest.gs"
{
  printf '%s\n' "$DEPS"
  printf '%s\n' "$REGION_DEPS"
} | grep . | sort -u > "$WORK/resolved_core.txt"
awk -F'\t' '!/^#/ && NF>=2 {print $1}' "$MANIFEST" | sort -u > "$WORK/manifest_mods.txt"
EXTRA_COUNT=0
: > "$ALL_IMPORTS"
for _m in $(comm -23 "$WORK/manifest_mods.txt" "$WORK/resolved_core.txt"); do
  printf 'import %s\n' "$_m" >> "$ALL_IMPORTS"
  EXTRA_COUNT=$((EXTRA_COUNT + 1))
done
if [ "$EXTRA_COUNT" -gt 0 ]; then
  printf 'fn extra_probe() -> int = 0;\n' >> "$ALL_IMPORTS"
  EXTRA_DEPS="$("$BUILD" --list-deps "$ALL_IMPORTS")"
  EXTRA_DEP_COUNT="$(printf '%s\n' "$EXTRA_DEPS" | grep -c . || true)"
  {
    cat "$WORK/resolved_core.txt"
    printf '%s\n' "$EXTRA_DEPS"
  } | grep . | sort -u > "$WORK/resolved_all.txt"
else
  EXTRA_DEP_COUNT=0
  cp "$WORK/resolved_core.txt" "$WORK/resolved_all.txt"
fi
TOTAL_RESOLVED="$(grep -c . "$WORK/resolved_all.txt" || true)"
if [ "$REGION_DEP_COUNT" -lt 2 ] || [ "$TOTAL_RESOLVED" -lt "$COUNT" ]; then
  echo "GS_STDLIB_IMPORTS_GATE=FAIL expected>=$COUNT got=$TOTAL_RESOLVED (scalar=$DEP_COUNT region=$REGION_DEP_COUNT extra=$EXTRA_DEP_COUNT)" >&2
  exit 1
fi

"$BUILD" "$WORK/consumer.gs" "$WORK/consumer.elf" --regions 0 --scalars 2 --scalar-result

# Expected for payload_bytes=100, codepoint=65 ('A'):
#   Wave 1-4 (30): 68932
#   Wave 5 (13) + service-kit (1):
#     nfc_ok=1, jint_ok=1, jq_ok=1, srot_n=2, eh_b=220, es_b=8192, ew_b=114,
#     h1_ka=1, hr_ok=1, hs_ok=1, png_s=65, png_w=2112, rast_b=64, sk_ok=200 -> 10975
#   std/checksum (1): cks=122504
#   Total (47 scalar + 2 region = 49/49): 68932 + 10975 + 122504 + 20 = 202431
{
  "$PACK" u64 100
  "$PACK" u64 65
} | "$ENV_EXEC" "$WORK/consumer.elf" > "$WORK/out.bin"

RES="$("$OD" i64 < "$WORK/out.bin" | { read -r first _rest; printf '%s' "$first"; })"
EXPECTED=208379
if [ "$RES" != "$EXPECTED" ]; then
  echo "GS_STDLIB_IMPORTS_GATE=FAIL got=$RES expected=$EXPECTED" >&2
  exit 1
fi

# 3. Verify cycle detection fails closed
echo 'import "./b.gs"' > "$WORK/a.gs"
echo 'import "./a.gs"' > "$WORK/b.gs"
if "$BUILD" --list-deps "$WORK/a.gs" >/dev/null 2>"$WORK/cyc.err"; then
  echo "GS_STDLIB_IMPORTS_GATE=FAIL cycle_not_detected" >&2
  exit 1
fi
grep -q "IMPORT_CYCLE" "$WORK/cyc.err" || {
  echo "GS_STDLIB_IMPORTS_GATE=FAIL bad_cycle_error" >&2
  exit 1
}

# 4. Regression: 80 nested lets compile & link zero-libc ELF64 (exceeds legacy 63-let limit)
{
  printf 'fn main(x:int) -> int =\n'
  _i=0
  while [ "$_i" -lt 80 ]; do
    printf '  let v%s = x + %s in\n' "$_i" "$_i"
    _i=$((_i + 1))
  done
  printf '  v0'
  _i=1
  while [ "$_i" -lt 80 ]; do
    printf ' + v%s' "$_i"
    _i=$((_i + 1))
  done
  printf ';\n'
} > "$WORK/let80.gs"
"$BUILD" "$WORK/let80.gs" "$WORK/let80.elf" --regions 0 --scalars 1 --scalar-result

# 5. Regression: fail-closed GS_LAUNCHER_PATH
DRV="$ROOT_DIR/selfhost-pure-gs/bin/gs_driver_p3.elf"
if GS_LAUNCHER_PATH="$WORK/no_such_launcher.elf" "$DRV" --verify-stack --json >/dev/null 2>"$WORK/lnch.err"; then
  echo "GS_STDLIB_IMPORTS_GATE=FAIL missing_launcher_not_rejected" >&2
  exit 1
fi
grep -q "E_LAUNCHER_MISSING" "$WORK/lnch.err" || {
  echo "GS_STDLIB_IMPORTS_GATE=FAIL bad_launcher_error" >&2
  exit 1
}

echo "GS_STDLIB_IMPORTS_GATE=PASS (manifest=$COUNT deps=$DEP_COUNT elf=$(wc -c < "$WORK/consumer.elf")B sum=$RES cycle_guard=OK let80=OK launcher_guard=OK)"

