#!/bin/sh
# Pillar 5: Native Zero-Libc Semantic Monotonicity Diff (`gs semantic-diff`).
# Compares <base.gs> vs <head.gs> using `gs-xray.sh audit` + `gs_semantic_diff_eval.elf`
# and proves monotonic strengthening directly inside `semantic_diff_gate.elf` (codes 0, 601..605).
# (0 cut, 0 awk, 0 python, 0 node, 0 new .c).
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

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
PURE_DIR="$ROOT_DIR/selfhost-pure-gs"
GATE="$PURE_DIR/gates/zero-md-semantic/semantic_diff_gate.elf"
PACK_LE="$PURE_DIR/bin/gs_pack_le.elf"
OD_READ="$PURE_DIR/bin/gs_od_read.elf"
EVAL_ELF="$SCRIPT_DIR/pure-gs/gs_semantic_diff_eval.elf"

[ -x "$GATE" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing executable: $GATE" >&2; exit 1; }
[ -x "$PACK_LE" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing executable: $PACK_LE" >&2; exit 1; }
[ -x "$OD_READ" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing executable: $OD_READ" >&2; exit 1; }
[ -x "$EVAL_ELF" ] || { echo "GS_SEMANTIC_DIFF_ERROR: missing executable: $EVAL_ELF" >&2; exit 1; }

mkdir -p "$ROOT_DIR/.gs-cache"
_b_aud="$ROOT_DIR/.gs-cache/.gs-sdiff-b-$$.aud"
_h_aud="$ROOT_DIR/.gs-cache/.gs-sdiff-h-$$.aud"
_in="$ROOT_DIR/.gs-cache/.gs-sdiff-$$.in"
trap 'rm -f "$_b_aud" "$_h_aud" "$_in"' EXIT HUP INT TERM

sh "$SCRIPT_DIR/gs-xray.sh" audit "$BASE" > "$_b_aud" 2>/dev/null || true
sh "$SCRIPT_DIR/gs-xray.sh" audit "$HEAD" > "$_h_aud" 2>/dev/null || true

METRICS=$("$EVAL_ELF" "$_b_aud" "$_h_aud")
set -- $METRICS
O_LAWS="$1"; N_LAWS="$2"; O_WIT="$3"; N_WIT="$4"; O_PCT="$5"; N_PCT="$6"; O_FNS="$7"; N_FNS="$8"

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
