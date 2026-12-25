#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="${GS_CODE_ROOT:-$(CDPATH= cd -- "$DIR/../.." && pwd)}"
ELF="$DIR/std-service-pilot.elf"
PACK="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"

if [ ! -f "$ELF" ]; then
  echo "STD_SERVICE_PILOT_SMOKE=FAIL missing_elf=$ELF" >&2
  exit 1
fi

if readelf -l "$ELF" | grep -qE 'INTERP|DYNAMIC'; then
  echo "STD_SERVICE_PILOT_SMOKE=FAIL not_zero_libc" >&2
  exit 1
fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-svc-pilot-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

# Test 1: valid POST /api payload_bytes=100, year=2024
{
  "$PACK" u64 100
  "$PACK" u64 2024
} | "$ENV_EXEC" "$ELF" > "$WORK/ok.bin"
RES_OK_RAW="$("$OD" i64 < "$WORK/ok.bin")"
RES_OK="${RES_OK_RAW%% *}"

# Test 2: oversized payload_bytes=5000 (>4096) -> sk_http_gate returns 413
{
  "$PACK" u64 5000
  "$PACK" u64 2024
} | "$ENV_EXEC" "$ELF" > "$WORK/err.bin"
RES_ERR_RAW="$("$OD" i64 < "$WORK/err.bin")"
RES_ERR="${RES_ERR_RAW%% *}"

if [ "$RES_OK" != "66058" ]; then
  echo "STD_SERVICE_PILOT_SMOKE=FAIL ok_got=$RES_OK expected=66058" >&2
  exit 1
fi

if [ "$RES_ERR" != "413" ]; then
  echo "STD_SERVICE_PILOT_SMOKE=FAIL err_got=$RES_ERR expected=413" >&2
  exit 1
fi

echo "STD_SERVICE_PILOT_SMOKE=OK ok_sum=$RES_OK err_413=$RES_ERR bytes=$(wc -c < "$ELF")"
