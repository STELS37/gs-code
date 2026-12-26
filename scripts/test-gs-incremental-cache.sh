#!/bin/sh
# Pure-POSIX smoke test for content-addressed incremental builds (S1..S5 CAS).
# Verifies:
#   1. Bit-exact ELF identity vs canonical scripts/gs-build.sh on apps/pure-gs/myvpn/main.gs
#   2. Full 5/5 stage cache HIT and real wall-clock speedup on warm rebuild
#   3. Multi-module std/ import build + partial invalidation (S1..S4 HIT, S5 MISS on --no-isolate)
#   4. Runtime smoke check on examples/std-service-pilot/main.gs ELF output
# Emits: GS_INCREMENTAL_CACHE=PASS ...

set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
INC="$SCRIPT_DIR/gs-incremental-build.sh"
REF="$SCRIPT_DIR/gs-build.sh"
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK="$BIN_DIR/gs_pack_le.elf"
OD="$BIN_DIR/gs_od_read.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"

if [ -x "$GS_SHA256" ]; then
  sha256_file() { "$ENV_EXEC" "$GS_SHA256" "$1" | { read -r h _r; printf '%s' "$h"; }; }
else
  sha256_file() { "$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$1"; }
fi

extract_metric() {
  _line="$1"
  _key="$2"
  _m_rest="${_line#*${_key}=}"; [ "$_m_rest" != "$_line" ] || return 0; _m_val=""; while [ -n "$_m_rest" ]; do _ch="$(printf '%.1s' "$_m_rest")"; case "$_ch" in [0-9]) _m_val="$_m_val$_ch"; _m_rest="${_m_rest#?}" ;; *) break ;; esac; done; [ -n "$_m_val" ] && printf '%s\n' "$_m_val" || true
}

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-inc-smoke-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
CACHE="$WORK/cas"

MYVPN_SRC="$ROOT_DIR/apps/pure-gs/myvpn/main.gs"
PILOT_SRC="$ROOT_DIR/examples/std-service-pilot/main.gs"

for f in "$INC" "$REF" "$MYVPN_SRC" "$PILOT_SRC" "$ENV_EXEC" "$PACK" "$OD"; do
  [ -f "$f" ] || { echo "GS_INCREMENTAL_CACHE=FAIL missing=$f" >&2; exit 1; }
done

# 1. Reference canonical build of myvpn/main.gs
sh "$REF" "$MYVPN_SRC" "$WORK/myvpn.ref.elf" --regions 0 --scalars 15 --scalar-result
REF_SHA="$(sha256_file "$WORK/myvpn.ref.elf")"

# 2. Cold incremental build of myvpn/main.gs
COLD_ERR="$(sh "$INC" "$MYVPN_SRC" "$WORK/myvpn.cold.elf" --cache-dir "$CACHE" --metrics --resolve-imports --regions 0 --scalars 15 --scalar-result 2>&1)"
COLD_SHA="$(sha256_file "$WORK/myvpn.cold.elf")"
[ "$COLD_SHA" = "$REF_SHA" ] || {
  echo "GS_INCREMENTAL_CACHE=FAIL reason=myvpn_cold_sha_mismatch ref=$REF_SHA cold=$COLD_SHA" >&2
  exit 1
}
case "$COLD_ERR" in
  *"s1=MISS:"*"s2=MISS:"*"s3=MISS:"*"s4=MISS:"*"s5=MISS:"*) ;;
  *) echo "GS_INCREMENTAL_CACHE=FAIL reason=expected_all_miss_cold got=$COLD_ERR" >&2; exit 1 ;;
esac
MYVPN_COLD_MS="$(extract_metric "$COLD_ERR" total_ms)"

# 3. Warm incremental build of myvpn/main.gs (5/5 HIT)
WARM_ERR="$(sh "$INC" "$MYVPN_SRC" "$WORK/myvpn.warm.elf" --cache-dir "$CACHE" --metrics --resolve-imports --regions 0 --scalars 15 --scalar-result 2>&1)"
WARM_SHA="$(sha256_file "$WORK/myvpn.warm.elf")"
[ "$WARM_SHA" = "$REF_SHA" ] || {
  echo "GS_INCREMENTAL_CACHE=FAIL reason=myvpn_warm_sha_mismatch ref=$REF_SHA warm=$WARM_SHA" >&2
  exit 1
}
case "$WARM_ERR" in
  *"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=HIT:"*) ;;
  *) echo "GS_INCREMENTAL_CACHE=FAIL reason=expected_all_hit_warm got=$WARM_ERR" >&2; exit 1 ;;
esac
MYVPN_WARM_MS="$(extract_metric "$WARM_ERR" total_ms)"
[ "$MYVPN_WARM_MS" -lt "$MYVPN_COLD_MS" ] || {
  echo "GS_INCREMENTAL_CACHE=FAIL reason=no_speedup_myvpn cold=${MYVPN_COLD_MS}ms warm=${MYVPN_WARM_MS}ms" >&2
  exit 1
}

# 4. Multi-module std/ pilot cold & warm & partial invalidation
PCOLD_ERR="$(sh "$INC" "$PILOT_SRC" "$WORK/pilot.cold.elf" --cache-dir "$CACHE" --metrics --resolve-imports --regions 0 --scalars 2 --scalar-result 2>&1)"
PCOLD_SHA="$(sha256_file "$WORK/pilot.cold.elf")"
PCOLD_MS="$(extract_metric "$PCOLD_ERR" total_ms)"

PWARM_ERR="$(sh "$INC" "$PILOT_SRC" "$WORK/pilot.warm.elf" --cache-dir "$CACHE" --metrics --resolve-imports --regions 0 --scalars 2 --scalar-result 2>&1)"
PWARM_SHA="$(sha256_file "$WORK/pilot.warm.elf")"
PWARM_MS="$(extract_metric "$PWARM_ERR" total_ms)"

[ "$PCOLD_SHA" = "$PWARM_SHA" ] || {
  echo "GS_INCREMENTAL_CACHE=FAIL reason=pilot_sha_mismatch cold=$PCOLD_SHA warm=$PWARM_SHA" >&2
  exit 1
}
case "$PWARM_ERR" in
  *"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=HIT:"*) ;;
  *) echo "GS_INCREMENTAL_CACHE=FAIL reason=expected_pilot_all_hit got=$PWARM_ERR" >&2; exit 1 ;;
esac

# Partial invalidation: flip --no-isolate -> S1..S4 HIT, S5 MISS
PPART_ERR="$(sh "$INC" "$PILOT_SRC" "$WORK/pilot.part.elf" --cache-dir "$CACHE" --metrics --resolve-imports --regions 0 --scalars 2 --scalar-result --no-isolate 2>&1)"
case "$PPART_ERR" in
  *"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=MISS:"*) ;;
  *) echo "GS_INCREMENTAL_CACHE=FAIL reason=expected_partial_s5_miss got=$PPART_ERR" >&2; exit 1 ;;
esac

# Runtime smoke check on cached pilot ELF
{
  "$PACK" u64 100
  "$PACK" u64 2024
} | "$ENV_EXEC" "$WORK/pilot.warm.elf" > "$WORK/ok.bin"
set -- $("$OD" i64 < "$WORK/ok.bin")
RES_OK="${1:-}"
{
  "$PACK" u64 5000
  "$PACK" u64 2024
} | "$ENV_EXEC" "$WORK/pilot.warm.elf" > "$WORK/err.bin"
set -- $("$OD" i64 < "$WORK/err.bin")
RES_ERR="${1:-}"

[ "$RES_OK" = "66058" ] || {
  echo "GS_INCREMENTAL_CACHE=FAIL reason=pilot_runtime_ok got=$RES_OK expected=66058" >&2
  exit 1
}
[ "$RES_ERR" = "413" ] || {
  echo "GS_INCREMENTAL_CACHE=FAIL reason=pilot_runtime_err got=$RES_ERR expected=413" >&2
  exit 1
}

echo "GS_INCREMENTAL_CACHE=PASS myvpn_cold=${MYVPN_COLD_MS}ms myvpn_warm=${MYVPN_WARM_MS}ms myvpn_sha=${COLD_SHA} pilot_cold=${PCOLD_MS}ms pilot_warm=${PWARM_MS}ms pilot_partial=S1-S4_HIT:S5_MISS"
echo "MYVPN_COLD_DETAIL: $COLD_ERR"
echo "MYVPN_WARM_DETAIL: $WARM_ERR"
echo "PILOT_COLD_DETAIL: $PCOLD_ERR"
echo "PILOT_WARM_DETAIL: $PWARM_ERR"
echo "PILOT_PART_DETAIL: $PPART_ERR"
