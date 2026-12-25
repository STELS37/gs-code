#!/bin/sh
# Pillar 5: Native Zero-Libc Semantic Monotonicity Diff (`gs semantic-diff`).
# Compares <base.gs> vs <head.gs> using `gs-xray.sh audit` metrics and proves
# monotonic strengthening directly inside `semantic_diff_gate.elf` (codes 0, 601..605).
#
# Usage:
#   scripts/gs-semantic-diff.sh <base.gs> <head.gs>
set -eu

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <base.gs> <head.gs>" >&2
  exit 2
fi

BASE="$1"
HEAD="$2"
[ -f "$BASE" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing base file: $BASE" >&2; exit 1; }
[ -f "$HEAD" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing head file: $HEAD" >&2; exit 1; }

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
PURE_DIR="$ROOT_DIR/selfhost-pure-gs"
GATE="$PURE_DIR/gates/zero-md-semantic/semantic_diff_gate.elf"
PACK_LE="$PURE_DIR/bin/gs_pack_le.elf"
OD_READ="$PURE_DIR/bin/gs_od_read.elf"

[ -x "$GATE" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing executable: $GATE" >&2; exit 1; }
[ -x "$PACK_LE" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing executable: $PACK_LE" >&2; exit 1; }
[ -x "$OD_READ" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing executable: $OD_READ" >&2; exit 1; }

extract_metrics() {
  _f="$1"
  _out=$(sh "$SCRIPT_DIR/gs-xray.sh" audit "$_f" 2>/dev/null || true)
  _row=$(printf '%s\n' "$_out" | tail -n 1)
  _laws=0; _wit=0; _fns=0; _acov=0
  for _t in $_row; do
    case "$_t" in
      laws=*) _laws=$(printf '%s' "$_t" | cut -d= -f2) ;;
      witnesses=*) _wit=$(printf '%s' "$_t" | cut -d= -f2) ;;
      functions=*) _fns=$(printf '%s' "$_t" | cut -d= -f2) ;;
      auto_covered=*) _acov=$(printf '%s' "$_t" | cut -d= -f2 | cut -d/ -f1) ;;
    esac
  done
  _pct=0
  if [ "$_fns" -gt 0 ]; then
    _pct=$((_acov * 100 / _fns))
  fi
  printf '%s %s %s %s\n' "$_laws" "$_wit" "$_pct" "$_fns"
}

BM=$(extract_metrics "$BASE")
HM=$(extract_metrics "$HEAD")
set -- $BM
O_LAWS="$1"; O_WIT="$2"; O_PCT="$3"; O_FNS="$4"
set -- $HM
N_LAWS="$1"; N_WIT="$2"; N_PCT="$3"; N_FNS="$4"

mkdir -p "$ROOT_DIR/.gs-cache"
_in="$ROOT_DIR/.gs-cache/.gs-sdiff-$$.in"
trap 'rm -f "$_in"' EXIT HUP INT TERM
"$PACK_LE" u64 "$O_LAWS" "$N_LAWS" "$O_WIT" "$N_WIT" "$O_PCT" "$N_PCT" "$O_FNS" "$N_FNS" > "$_in"
RC=$("$GATE" < "$_in" | "$OD_READ" i64)
set -- $RC; RC="$1"

if [ "$RC" = "0" ]; then
  echo "GS_SEMANTIC_DIFF=PASS rc=0 laws=$O_LAWS->$N_LAWS wit=$O_WIT->$N_WIT cov=$O_PCT%->$N_PCT% fns=$O_FNS->$N_FNS base=$BASE head=$HEAD"
  exit 0
fi

REASON="unknown_$RC"
case "$RC" in
  601) REASON="law_dropped" ;;
  602) REASON="witness_dropped" ;;
  603) REASON="coverage_regressed" ;;
  604) REASON="unwitnessed_fn_growth" ;;
  605) REASON="invalid_fn_count" ;;
esac
echo "GS_SEMANTIC_DIFF=FAIL rc=$RC reason=$REASON laws=$O_LAWS->$N_LAWS wit=$O_WIT->$N_WIT cov=$O_PCT%->$N_PCT% fns=$O_FNS->$N_FNS base=$BASE head=$HEAD" >&2
exit 1
