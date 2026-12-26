#!/bin/sh
# Pillar 5: Unified Single-Command Semantic Suite Gate (`gs semantic-suite`).
# Runs ALL 5 Pillar 5 fail-closed verification layers on <dir>:
#   1. Parallel executable law & witness verification (gs-law-verify.sh --dir)
#   2. Whole-fleet call-graph audit & uncovered dead-code detector (gs-xray.sh audit)
#   3. Zero-libc semantic policy gate ELF64 (semantic_policy_gate.elf)
#   4. Zero-libc Warshall topology reachability proof (topology_reachability_verifier.elf)
#   5. Zero-libc FSM reachability/deadlock/livelock proof (machine_reachability_verifier.elf)
#
# Usage:
#   scripts/gs-semantic-suite.sh <directory> [--strict-path]
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <directory> [--strict-path]" >&2
  exit 2
fi

DIR="$1"
shift 1
STRICT_FLAG=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --strict-path) STRICT_FLAG="--strict-path"; shift ;;
    *) echo "GS_SEMANTIC_SUITE_ERROR: unknown option: $1" >&2; exit 2 ;;
  esac
done

[ -d "$DIR" ] || { echo "GS_SEMANTIC_SUITE_ERROR: missing directory: $DIR" >&2; exit 1; }

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
PURE_DIR="$ROOT_DIR/selfhost-pure-gs"
SEM_GATE="$PURE_DIR/gates/zero-md-semantic/semantic_policy_gate.elf"
PACK_LE="$PURE_DIR/bin/gs_pack_le.elf"
OD_READ="$PURE_DIR/bin/gs_od_read.elf"

T0=$(date +%s%3N 2>/dev/null || echo 0)

# Layer 1: Parallel executable laws & witnesses
LAW_OUT=$(sh "$SCRIPT_DIR/gs-law-verify.sh" --dir "$DIR")
printf '%s\n' "$LAW_OUT"

# Layer 2: Whole-fleet call-graph audit & uncovered detector
AUD_OUT=$(sh "$SCRIPT_DIR/gs-xray.sh" audit "$DIR")
printf '%s\n' "$AUD_OUT"
AUD_SUM=""; while IFS= read -r _tl || [ -n "$_tl" ]; do AUD_SUM="$_tl"; done <<EOF_AUD
$AUD_OUT
EOF_AUD

SG_FILES=0; SG_SEM=0; SG_TOPO=0; SG_MACH=0; SG_LAWS=0; SG_WIT=0; SG_FNS=0; SG_ACOV=0; SG_VIOL=0
for _tok in $AUD_SUM; do
  case "$_tok" in
    files=*) SG_FILES=${_tok#*=} ;;
    semantic_files=*) _sv=${_tok#*=}; SG_SEM=${_sv%%/*} ;;
    topologies=*) SG_TOPO=${_tok#*=} ;;
    machines=*) SG_MACH=${_tok#*=} ;;
    laws=*) SG_LAWS=${_tok#*=} ;;
    witnesses=*) SG_WIT=${_tok#*=} ;;
    functions=*) SG_FNS=${_tok#*=} ;;
    auto_covered=*) _sv=${_tok#*=}; SG_ACOV=${_sv%%/*} ;;
    transitive_forbid_violations=*) SG_VIOL=${_tok#*=} ;;
  esac
done

# Layer 3: Zero-libc semantic_policy_gate.elf
mkdir -p "$ROOT_DIR/.gs-cache"
_gin="$ROOT_DIR/.gs-cache/.gs-suite-$$.in"
trap 'rm -f "$_gin"' EXIT HUP INT TERM
"$PACK_LE" u64 "$SG_FILES" "$SG_SEM" "$SG_TOPO" "$SG_MACH" "$SG_LAWS" "$SG_WIT" "$SG_FNS" "$SG_ACOV" "$SG_VIOL" 0 > "$_gin"
SEM_RC=$("$SEM_GATE" < "$_gin" | "$OD_READ" i64)
set -- $SEM_RC; SEM_RC="$1"
echo "GS_SEMANTIC_GATE_RESULT=$SEM_RC (files=$SG_SEM/$SG_FILES topologies=$SG_TOPO machines=$SG_MACH laws=$SG_LAWS witnesses=$SG_WIT auto_cov=$SG_ACOV/$SG_FNS violations=$SG_VIOL)"
[ "$SEM_RC" = "0" ] || exit 1

# Layer 4: Zero-libc Warshall topology proof
sh "$SCRIPT_DIR/gs-topology-prove.sh" --dir "$DIR" --check-undeclared $STRICT_FLAG

# Layer 5: Zero-libc FSM reachability/deadlock/livelock proof
sh "$SCRIPT_DIR/gs-machine-prove.sh" --dir "$DIR"

# Layer 6: Zero-libc per-file law & witness density proof (law_coverage_verifier.elf)
LAW_COV_GATE="$PURE_DIR/gates/zero-md-semantic/law_coverage_verifier.elf"
_lc_ok=0; _lc_tot=0
_lc_rows=""; _t=$(printf '\t'); while IFS= read -r _al || [ -n "$_al" ]; do case "$_al" in *.gs\ *|*.gs${_t}*) _lc_rows="${_lc_rows:+$_lc_rows
}$_al" ;; esac; done <<EOF_AUD
$AUD_OUT
EOF_AUD
_lc_rows=$(printf '%b' "$_lc_rows")
_old_ifs="$IFS"
IFS='
'
for _row in $_lc_rows; do
  IFS="$_old_ifs"
  set -- $_row
  _rf="$1"; _rl="$5"; _rw="$6"; _rfn="$7"
  _lc_tot=$((_lc_tot + 1))
  "$PACK_LE" u64 "$_rl" "$_rw" "$_rfn" 1 > "$_gin"
  _lc_rc=$("$LAW_COV_GATE" < "$_gin" | "$OD_READ" i64)
  set -- $_lc_rc; _lc_rc="$1"
  if [ "$_lc_rc" != "0" ]; then
    echo "GS_LAW_COVERAGE_GATE=FAIL rc=$_lc_rc laws=$_rl witnesses=$_rw fns=$_rfn file=$_rf" >&2
    exit 1
  fi
  _lc_ok=$((_lc_ok + 1))
  IFS='
'
done
IFS="$_old_ifs"
echo "GS_LAW_COVERAGE_GATE_RESULT=0 (files=$_lc_ok/$_lc_tot verifier=law_coverage_verifier.elf)"

T1=$(date +%s%3N 2>/dev/null || echo 0)
ELAPSED=$((T1 - T0))
echo "GS_SEMANTIC_SUITE=PASS layers=6/6 files=$SG_SEM/$SG_FILES laws=$SG_LAWS witnesses=$SG_WIT auto_cov=$SG_ACOV/$SG_FNS law_cov=$_lc_ok/$_lc_tot elapsed_ms=$ELAPSED dir=$DIR"
