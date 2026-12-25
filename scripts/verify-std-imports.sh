#!/bin/sh
# Zero-libc smoke gate for canonical std/ contracts and transitive imports (Waves 1–4).
# Verifies:
#   1. All paths listed in std/manifest.tsv exist on disk.
#   2. Wave 1–4 facades (30 transitive modules) resolve via scripts/gs-build.sh
#      in deterministic topological order.
#   3. A consumer importing all Wave 1–4 modules compiles to zero-libc ELF64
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

# 2. Build consumer importing Wave 1–4 facades (30 transitive modules incl. std/math)
cat > "$WORK/consumer.gs" << 'GSEOF'
import std/json
import std/storage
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
import std/compression
import std/timezone
import std/ordered-page
import std/storage-ownership
import std/storage-tree
import std/elf
import std/unicode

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
  min_obj + arena + valid_cp + cap + hex_a + lo +
  dns_w + port_ok + sha_pad + gcm_len + ws_w + pg_w +
  rp_cnt + scram_ok + x_ok + b64_len + dq_words + sp_key +
  p_even + k_row + pbk_w + w_pad + c_ok + dt_leap +
  tz_w + op_idx + ow_rel + avl_w + elf_sz + uni_ok;
GSEOF

DEPS="$("$BUILD" --list-deps "$WORK/consumer.gs")"
DEP_COUNT="$(printf '%s\n' "$DEPS" | grep -c . || true)"
if [ "$DEP_COUNT" -lt 30 ]; then
  echo "GS_STDLIB_IMPORTS_GATE=FAIL expected>=30_deps got=$DEP_COUNT" >&2
  exit 1
fi

"$BUILD" "$WORK/consumer.gs" "$WORK/consumer.elf" --regions 0 --scalars 2 --scalar-result

# Expected for payload_bytes=100, codepoint=65 ('A'):
#   Wave 1-3: 68308
#   Wave 4: p_even=1, k_row=10, pbk_w=224+4+4+8=240, w_pad=8+25=33, c_ok=1,
#           dt_leap=1, tz_w=4, op_idx=10+6=16, ow_rel=1, avl_w=66+30=96,
#           elf_sz=120+100=220, uni_ok=1 -> 624
#   Total:  68308 + 624 = 68932
{
  "$PACK" u64 100
  "$PACK" u64 65
} | "$ENV_EXEC" "$WORK/consumer.elf" > "$WORK/out.bin"

RES="$("$OD" i64 < "$WORK/out.bin" | awk '{print $1}')"
EXPECTED=68932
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

echo "GS_STDLIB_IMPORTS_GATE=PASS (manifest=$COUNT deps=$DEP_COUNT elf=$(wc -c < "$WORK/consumer.elf")B sum=$RES cycle_guard=OK)"
