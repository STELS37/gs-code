#!/bin/sh
# Pillar 5: Native Zero-Libc Topology Reachability Prover (`gs topology-prove`).
# Extracts topology nodes/edges/forbids + call-graph (incl. helpers & HOF callbacks) from .gs files,
# encodes them into split 32+32 bit 8x8 adjacency matrices, and proves transitive closure invariants
# directly inside compiled zero-libc ELF64 (`topology_reachability_verifier.elf`).
#
# Usage:
#   scripts/gs-topology-prove.sh <file.gs> [--check-undeclared]
#   scripts/gs-topology-prove.sh --dir <directory> [--check-undeclared]
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <file.gs> | --dir <directory> [--check-undeclared]" >&2
  exit 2
fi

DIR_MODE=0
TARGET=""
CHECK_UNDEC=0
STRICT_PATH=0

if [ "$1" = "--dir" ]; then
  [ "$#" -ge 2 ] || { echo "GS_TOPO_PROVE_ERROR: --dir requires <directory>" >&2; exit 2; }
  DIR_MODE=1
  TARGET="$2"
  shift 2
else
  TARGET="$1"
  shift 1
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --check-undeclared) CHECK_UNDEC=1; shift ;;
    --strict-path) STRICT_PATH=1; shift ;;
    *) echo "GS_TOPO_PROVE_ERROR: unknown option: $1" >&2; exit 2 ;;
  esac
done

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
VERIFIER="$ROOT_DIR/selfhost-pure-gs/gates/zero-md-semantic/topology_reachability_verifier.elf"
PACK_LE="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"
OD_READ="$ROOT_DIR/selfhost-pure-gs/bin/gs_od_read.elf"

[ -x "$VERIFIER" ] || { echo "GS_TOPO_PROVE_ERROR: missing executable: $VERIFIER" >&2; exit 1; }
[ -x "$PACK_LE" ] || { echo "GS_TOPO_PROVE_ERROR: missing executable: $PACK_LE" >&2; exit 1; }
[ -x "$OD_READ" ] || { echo "GS_TOPO_PROVE_ERROR: missing executable: $OD_READ" >&2; exit 1; }

if [ "$DIR_MODE" -eq 1 ]; then
  [ -d "$TARGET" ] || { echo "GS_TOPO_PROVE_ERROR: missing directory: $TARGET" >&2; exit 1; }
  _files=0; _passed=0; _failed=0
  _walk_gs() {
    _wg_dir="$1"; _wg_rem="$2"
    for _wg_e in "$_wg_dir"/*; do
      [ -e "$_wg_e" ] || continue
      if [ -f "$_wg_e" ] && [ "${_wg_e%.gs}" != "$_wg_e" ]; then
        printf '%s\n' "$_wg_e"
      elif [ -d "$_wg_e" ] && [ ! -L "$_wg_e" ] && [ "$_wg_rem" -gt 1 ]; then
        _walk_gs "$_wg_e" $((_wg_rem - 1))
      fi
    done
  }
  for _f in $(_walk_gs "$TARGET" 3 | LC_ALL=C sort); do
    _ht=0; _t=$(printf '\t'); while IFS= read -r _tl || [ -n "$_tl" ]; do _tt="${_tl#${_tl%%[![:space:]]*}}"; case "$_tt" in "topology "[A-Za-z_]*|"topology${_t}"[A-Za-z_]*) _ht=1; break ;; esac; done < "$_f"; [ "$_ht" -eq 1 ] || continue
    _files=$((_files + 1))
    _flags=""
    [ "$CHECK_UNDEC" -eq 1 ] && _flags="$_flags --check-undeclared"
    [ "$STRICT_PATH" -eq 1 ] && _flags="$_flags --strict-path"
    if "$0" "$_f" $_flags; then _passed=$((_passed + 1)); else _failed=$((_failed + 1)); fi
  done
  if [ "$_failed" -gt 0 ]; then
    echo "GS_TOPOLOGY_PROVE_DIR=FAIL files=$_passed/$_files failed=$_failed dir=$TARGET" >&2
    exit 1
  fi
  echo "GS_TOPOLOGY_PROVE_DIR=PASS files=$_passed/$_files dir=$TARGET verifier=topology_reachability_verifier.elf"
  exit 0
fi

[ -f "$TARGET" ] || { echo "GS_TOPO_PROVE_ERROR: missing file: $TARGET" >&2; exit 1; }

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.gs-topo-prove-$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

TOPO_EXTRACT="$ROOT_DIR/scripts/pure-gs/gs_topology_extract.elf"
[ -x "$TOPO_EXTRACT" ] || { echo "GS_TOPO_PROVE_ERROR: missing executable: $TOPO_EXTRACT" >&2; exit 1; }
# Extract 7 scalar matrix words (call_lo call_hi allow_lo allow_hi forb_lo forb_hi node_count)
MAT_LINE=$("$TOPO_EXTRACT" "$TARGET")
set -- $MAT_LINE
if [ "$1" = "OVERFLOW" ]; then
  echo "GS_TOPOLOGY_PROVE=SKIP nodes=$2 (>8 matrix limit) file=$TARGET"
  exit 0
fi

CALL_LO="$1"; CALL_HI="$2"; ALLOW_LO="$3"; ALLOW_HI="$4"; FORB_LO="$5"; FORB_HI="$6"; NCNT="$7"
"$PACK_LE" u64 "$CALL_LO" "$CALL_HI" "$ALLOW_LO" "$ALLOW_HI" "$FORB_LO" "$FORB_HI" "$CHECK_UNDEC" "$STRICT_PATH" > "$WORK/in.bin"
RC=$("$VERIFIER" < "$WORK/in.bin" | "$OD_READ" i64)
set -- $RC; RC="$1"

if [ "$RC" = "0" ]; then
  echo "GS_TOPOLOGY_PROVE=PASS nodes=$NCNT rc=0 file=$TARGET"
  exit 0
fi
REASON="unknown_$RC"
case "$RC" in
  301) REASON="forbidden_transitive_call" ;;
  302) REASON="undeclared_cross_node_edge" ;;
esac
echo "GS_TOPOLOGY_PROVE=FAIL nodes=$NCNT rc=$RC reason=$REASON file=$TARGET" >&2
exit 1
