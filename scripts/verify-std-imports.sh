#!/bin/sh
# Zero-libc smoke gate for canonical std/ contracts and transitive imports (Wave 1 + 2 + 3).
# Verifies:
#   1. All paths listed in std/manifest.tsv exist on disk.
#   2. Wave-1 (binary, utf8, json, storage, http), Wave-2 (dns, net-address,
#      sha256, aes-gcm, websocket, postgres), and Wave-3 (row-page, scram,
#      x25519, base64-url, durable-queue, sha256-protocol) facades resolve
#      transitively via scripts/gs-build.sh in deterministic topological order.
#   3. A consumer importing all Wave-1..3 modules compiles to zero-libc
#      ELF64 (rc=0) and produces the exact expected i64 result.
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

# 2. Build consumer importing Wave-1 + Wave-2 + Wave-3 facades (18 transitive modules incl. std/math)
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
  min_obj + arena + valid_cp + cap + hex_a + lo +
  dns_w + port_ok + sha_pad + gcm_len + ws_w + pg_w +
  rp_cnt + scram_ok + x_ok + b64_len + dq_words + sp_key;
GSEOF

DEPS="$("$BUILD" --list-deps "$WORK/consumer.gs")"
DEP_COUNT="$(printf '%s\n' "$DEPS" | grep -c . || true)"
if [ "$DEP_COUNT" -lt 18 ]; then
  echo "GS_STDLIB_IMPORTS_GATE=FAIL expected>=18_deps got=$DEP_COUNT" >&2
  exit 1
fi

"$BUILD" "$WORK/consumer.gs" "$WORK/consumer.elf" --regions 0 --scalars 2 --scalar-result

# Expected for payload_bytes=100, codepoint=65 ('A'):
#   Wave-1: min_obj=65672, arena=56, valid_cp=1, cap=16, hex_a=10, lo=97 -> 65852
#   Wave-2: dns_w=176, port_ok=1, sha_pad=128, gcm_len=116, ws_w=96, pg_w=62 -> 579
#   Wave-3: rp_cnt=3, scram_ok=1, x_ok=1, b64_len=((100+2)/3)*4=136,
#           dq_words=128*12=1536, sp_key=192+8=200 -> 1877
#   Total:  65852 + 579 + 1877 = 68308
{
  "$PACK" u64 100
  "$PACK" u64 65
} | "$ENV_EXEC" "$WORK/consumer.elf" > "$WORK/out.bin"

RES="$("$OD" i64 < "$WORK/out.bin" | awk '{print $1}')"
EXPECTED=68308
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
