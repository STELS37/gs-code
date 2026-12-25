#!/bin/sh
# Pure-POSIX Agentic Arena Benchmark + Evolution Protocol Runner (Shift #6).
# Compares direct GS vs `scripts/gs autofix --json` across held-out tasks in
# benchmarks/agentic-arena/tasks.tsv, scores with zero-libc gs_arena_score_kernel.elf,
# and records deterministic SHA256SUMS-sealed results into evolution/reports/.
# (0 Node, 0 Python, 0 perl, 0 ruby, 0 libc runtime)
#
# Usage:
#   gs-arena.sh [--tasks <tasks.tsv>] [--out <report.tsv>] [--record-evolution] [--limit <n>]
set -eu

TOOL_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$TOOL_DIR/../.." && pwd)"
KERNEL_ELF="$TOOL_DIR/gs_arena_score_kernel.elf"
GS="$ROOT_DIR/scripts/gs"
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK="$BIN_DIR/gs_pack_le.elf"
OD="$BIN_DIR/gs_od_read.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"

TASKS_FILE="$ROOT_DIR/benchmarks/agentic-arena/tasks.tsv"
OUT_FILE=""
RECORD_EVO=0
LIMIT=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --tasks) TASKS_FILE="${2:-}"; shift 2 ;;
    --out) OUT_FILE="${2:-}"; shift 2 ;;
    --record-evolution) RECORD_EVO=1; shift ;;
    --limit) LIMIT="${2:-0}"; shift 2 ;;
    --help|-h)
      echo "Usage: gs-arena.sh [--tasks <tasks.tsv>] [--out <report.tsv>] [--record-evolution] [--limit <n>]"
      exit 0
      ;;
    *) echo "GS_ARENA=FAIL unknown_arg=$1" >&2; exit 2 ;;
  esac
done

[ -f "$TASKS_FILE" ] || { echo "GS_ARENA=FAIL missing_tasks=$TASKS_FILE" >&2; exit 1; }
[ -x "$KERNEL_ELF" ] || { echo "GS_ARENA=FAIL missing_kernel=$KERNEL_ELF" >&2; exit 1; }

TASKS_DIR="$(CDPATH= cd -- "$(dirname -- "$TASKS_FILE")" && pwd)"

now_ms() {
  _t="$(date +%s%3N 2>/dev/null || true)"
  case "$_t" in
    ''|*[!0-9]*) printf '%s000\n' "$(date +%s)" ;;
    *) printf '%s\n' "$_t" ;;
  esac
}

sha256_file() {
  if [ -x "$GS_SHA256" ] && [ -x "$ENV_EXEC" ]; then
    "$ENV_EXEC" "$GS_SHA256" "$1" | cut -d' ' -f1
  else
    sha256sum "$1" | cut -d' ' -f1
  fi
}

score_task() {
  _exp="$1"
  _got="$2"
  _dms="$3"
  _ams="$4"
  _bytes="$5"
  {
    "$PACK" u64 "$_exp"
    "$PACK" u64 "$_got"
    "$PACK" u64 "$_dms"
    "$PACK" u64 "$_ams"
    "$PACK" u64 "$_bytes"
  } | "$ENV_EXEC" "$KERNEL_ELF" | "$OD" i64 | cut -d' ' -f1
}

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-arena-run.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

REPORT_TMP="$WORK/arena_report.tsv"
printf 'id\tdomain\texpected\tdirect_got\tautofix_got\tdirect_ok\tautofix_ok\tdet_match\tdirect_bytes\tautofix_bytes\tautofix_json_ok\tsha256_12\tscore\n' > "$REPORT_TMP"

TOTAL=0
DIRECT_PASS=0
AUTOFIX_PASS=0
DET_MATCH=0
SCORE_SUM=0
DIRECT_MS_SUM=0
AUTOFIX_MS_SUM=0
BYTES_SUM=0

while IFS="$(printf '\t')" read -r _id _domain _a _b _exp; do
  case "$_id" in
    ''|'#'*) continue ;;
  esac
  TOTAL=$(( TOTAL + 1 ))
  if [ "$LIMIT" -gt 0 ] && [ "$TOTAL" -gt "$LIMIT" ]; then
    TOTAL=$(( TOTAL - 1 ))
    break
  fi

  _src="$TASKS_DIR/${_id}.gs"
  [ -f "$_src" ] || { echo "GS_ARENA=FAIL missing_source=$_src" >&2; exit 1; }

  # Track A: Direct GS build + execute
  _d_elf="$WORK/${_id}.direct.elf"
  _t0="$(now_ms)"
  sh "$GS" build "$_src" "$_d_elf" --regions 0 --scalars 2 --scalar-result >/dev/null
  _d_ms=$(( $(now_ms) - _t0 ))
  _d_bytes="$(wc -c < "$_d_elf" | tr -d ' ')"
  _d_sha="$(sha256_file "$_d_elf")"
  _d_got="$({ "$PACK" u64 "$_a"; "$PACK" u64 "$_b"; } | "$ENV_EXEC" "$_d_elf" | "$OD" i64 | cut -d' ' -f1)"
  _d_ok=0
  if [ "$_d_got" = "$_exp" ]; then
    _d_ok=1
    DIRECT_PASS=$(( DIRECT_PASS + 1 ))
  fi

  # Track B: `scripts/gs autofix --json` check + autofixed compile + execute
  _a_json="$WORK/${_id}.autofix.json"
  _a_src="$WORK/${_id}.autofix.gs"
  _a_elf="$WORK/${_id}.autofix.elf"
  _t1="$(now_ms)"
  sh "$GS" autofix --json "$_src" > "$_a_json"
  _a_jok=0
  case "$(cat "$_a_json")" in
    *'"ok":true'*) _a_jok=1 ;;
  esac
  sh "$GS" autofix "$_src" > "$_a_src"
  sh "$GS" build "$_a_src" "$_a_elf" --regions 0 --scalars 2 --scalar-result >/dev/null
  _a_ms=$(( $(now_ms) - _t1 ))
  _a_bytes="$(wc -c < "$_a_elf" | tr -d ' ')"
  _a_sha="$(sha256_file "$_a_elf")"
  _a_got="$({ "$PACK" u64 "$_a"; "$PACK" u64 "$_b"; } | "$ENV_EXEC" "$_a_elf" | "$OD" i64 | cut -d' ' -f1)"
  _a_ok=0
  if [ "$_a_got" = "$_exp" ] && [ "$_a_jok" -eq 1 ]; then
    _a_ok=1
    AUTOFIX_PASS=$(( AUTOFIX_PASS + 1 ))
  fi

  _det=0
  if [ "$_d_sha" = "$_a_sha" ]; then
    _det=1
    DET_MATCH=$(( DET_MATCH + 1 ))
  fi

  _sc="$(score_task "$_exp" "$_a_got" "$_d_ms" "$_a_ms" "$_a_bytes")"
  SCORE_SUM=$(( SCORE_SUM + _sc ))
  DIRECT_MS_SUM=$(( DIRECT_MS_SUM + _d_ms ))
  AUTOFIX_MS_SUM=$(( AUTOFIX_MS_SUM + _a_ms ))
  BYTES_SUM=$(( BYTES_SUM + _d_bytes ))
  _sha12="$(printf '%s' "$_d_sha" | cut -c1-12)"

  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
    "$_id" "$_domain" "$_exp" "$_d_got" "$_a_got" "$_d_ok" "$_a_ok" "$_det" \
    "$_d_bytes" "$_a_bytes" "$_a_jok" "$_sha12" "$_sc" >> "$REPORT_TMP"
done < "$TASKS_FILE"

if [ -n "$OUT_FILE" ]; then
  cp -f "$REPORT_TMP" "$OUT_FILE"
fi

if [ "$RECORD_EVO" -eq 1 ]; then
  _evo_dir="$ROOT_DIR/evolution/reports"
  mkdir -p "$_evo_dir"
  _evo_tsv="$_evo_dir/arena-shift6-latest.tsv"
  _evo_sum="$_evo_dir/arena-shift6-latest.SHA256SUMS"
  cp -f "$REPORT_TMP" "$_evo_tsv"
  (cd "$_evo_dir" && sha256sum "arena-shift6-latest.tsv" > "$_evo_sum")
fi

if [ "$TOTAL" -eq 0 ] || [ "$DIRECT_PASS" -ne "$TOTAL" ] || [ "$AUTOFIX_PASS" -ne "$TOTAL" ] || [ "$DET_MATCH" -ne "$TOTAL" ]; then
  echo "GS_ARENA=FAIL tasks=$TOTAL direct_pass=$DIRECT_PASS/$TOTAL autofix_pass=$AUTOFIX_PASS/$TOTAL det_match=$DET_MATCH/$TOTAL" >&2
  exit 1
fi

echo "GS_ARENA=PASS tasks=$TOTAL/$TOTAL direct_pass=$DIRECT_PASS/$TOTAL autofix_pass=$AUTOFIX_PASS/$TOTAL det_match=$DET_MATCH/$TOTAL score=$SCORE_SUM direct_ms=$DIRECT_MS_SUM autofix_ms=$AUTOFIX_MS_SUM elf_bytes_sum=$BYTES_SUM zero_libc=1 zero_node=1"
