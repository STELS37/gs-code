#!/bin/sh
# Zero-libc smoke gate for canonical std/ contracts and transitive imports.
# Verifies:
#   1. All paths listed in std/manifest.tsv exist on disk.
#   2. Wave-1 facades (std/binary, std/utf8, std/json, std/storage, std/http)
#      resolve transitively via scripts/gs-build.sh in deterministic topo order.
#   3. A consumer importing std/json, std/storage, and std/http compiles to
#      ELF64 (zero-libc) and produces the exact expected i64 result.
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

# 2. Build consumer importing std/json, std/storage, and std/http (pulls std/utf8, std/binary, std/math)
cat > "$WORK/consumer.gs" << 'GSEOF'
import std/json
import std/storage
import std/http

fn app_main(payload_bytes:int, codepoint:int) -> int =
  let min_obj = std_storage_min_object_bytes(payload_bytes) in
  let arena = std_json_arena_words(4) in
  let valid_cp = std_utf8_valid_scalar(codepoint) in
  let cap = std_http_descriptor_capacity(48) in
  let hex_a = std_json_hex(65) in
  let lo = std_http_lower(65) in
  min_obj + arena + valid_cp + cap + hex_a + lo;
GSEOF

DEPS="$("$BUILD" --list-deps "$WORK/consumer.gs")"
DEP_COUNT="$(printf '%s\n' "$DEPS" | grep -c . || true)"
if [ "$DEP_COUNT" -lt 6 ]; then
  echo "GS_STDLIB_IMPORTS_GATE=FAIL expected>=6_deps got=$DEP_COUNT" >&2
  exit 1
fi

"$BUILD" "$WORK/consumer.gs" "$WORK/consumer.elf" --regions 0 --scalars 2 --scalar-result

# Expected for payload_bytes=100, codepoint=65 ('A'):
#   min_obj = 120 + 1 * (65536 + 16) = 65672
#   arena   = 16 + 4 * 10 = 56
#   valid_cp = 1
#   cap     = 48 - 32 = 16
#   hex_a   = 10
#   lo      = 97
#   sum     = 65672 + 56 + 1 + 16 + 10 + 97 = 65852
{
  "$PACK" u64 100
  "$PACK" u64 65
} | "$ENV_EXEC" "$WORK/consumer.elf" > "$WORK/out.bin"

RES="$("$OD" i64 < "$WORK/out.bin" | awk '{print $1}')"
EXPECTED=65852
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
