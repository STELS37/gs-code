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

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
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
    grep -qE '^[[:space:]]*topology[[:space:]]+[A-Za-z_]' "$_f" || continue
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

# Extract 7 scalar matrix words (call_lo call_hi allow_lo allow_hi forb_lo forb_hi node_count)
MAT_LINE=$(awk -v f="$TARGET" '
function find_body_eq(s,   p, prev, nextc) {
  for (p=1; p<=length(s); p++) {
    if (substr(s,p,1) == "=") {
      prev=(p>1 ? substr(s,p-1,1) : "")
      nextc=(p<length(s) ? substr(s,p+1,1) : "")
      if (prev != "<" && prev != ">" && prev != "=" && prev != "!" && nextc != "=") return p
    }
  }
  return 0
}
function add_bit(is_hi, idx, val_arr,   b, v, i, bit) {
  b = (idx >= 32 ? idx - 32 : idx)
  bit = 1
  for (i=0; i<b; i++) bit *= 2
  if (is_hi) {
    if (!(("h", idx) in val_arr)) { val_arr["h", idx] = 1; return bit }
  } else {
    if (!(("l", idx) in val_arr)) { val_arr["l", idx] = 1; return bit }
  }
  return 0
}
BEGIN {
  in_topo=0; ncnt=0; pnode=""; cur_fn=""
  while ((getline line < f) > 0) {
    sub(/\/\/.*$/, "", line)
    gsub(/^[ \t]+|[ \t]+$/, "", line)
    if (line == "") continue
    if (in_topo) {
      if (line ~ /\}/) { in_topo=0; continue }
      if (line ~ /^node[ \t]+/) {
        r=line; sub(/^node[ \t]+/, "", r); sub(/[ \t\[;].*$/, "", r)
        if (r != "" && !(r in nidx)) {
          nidx[r]=ncnt; ncnt++
        }
      } else if (line ~ /^edge[ \t]+/) {
        r=line; sub(/^edge[ \t]+/, "", r); sub(/;.*$/, "", r)
        ap=index(r, "->")
        if (ap>0) {
          l=substr(r,1,ap-1); gsub(/[ \t]+/,"",l)
          ri=substr(r,ap+2); gsub(/[ \t]+/,"",ri)
          if (!(l in nidx)) { nidx[l]=ncnt; ncnt++ }
          if (!(ri in nidx)) { nidx[ri]=ncnt; ncnt++ }
          allow_e[l SUBSEP ri]=1
        }
      } else if (line ~ /^forbid[ \t]+/) {
        r=line; sub(/^forbid[ \t]+/, "", r); sub(/;.*$/, "", r)
        ap=index(r, "->")
        if (ap>0) {
          l=substr(r,1,ap-1); gsub(/[ \t]+/,"",l)
          ri=substr(r,ap+2); gsub(/[ \t]+/,"",ri)
          if (!(l in nidx)) { nidx[l]=ncnt; ncnt++ }
          if (!(ri in nidx)) { nidx[ri]=ncnt; ncnt++ }
          forb_e[l SUBSEP ri]=1
        }
      }
      continue
    }
    if (line ~ /^topology[ \t]+/) {
      if (line ~ /\{.*\}/) {
        tb=line; sub(/^[^\{]*\{/, "", tb); sub(/\}.*$/, "", tb)
        tn=split(tb, ts, ";")
        for (ti=1; ti<=tn; ti++) {
          st=ts[ti]; gsub(/^[ \t]+|[ \t]+$/, "", st)
          if (st ~ /^node[ \t]+/) {
            r=st; sub(/^node[ \t]+/, "", r); sub(/[ \t\[;].*$/, "", r)
            if (r != "" && !(r in nidx)) { nidx[r]=ncnt; ncnt++ }
          } else if (st ~ /^edge[ \t]+/) {
            r=st; sub(/^edge[ \t]+/, "", r); ap=index(r, "->")
            if (ap>0) {
              l=substr(r,1,ap-1); gsub(/[ \t]+/,"",l)
              ri=substr(r,ap+2); gsub(/[ \t]+/,"",ri)
              if (!(l in nidx)) { nidx[l]=ncnt; ncnt++ }
              if (!(ri in nidx)) { nidx[ri]=ncnt; ncnt++ }
              allow_e[l SUBSEP ri]=1
            }
          } else if (st ~ /^forbid[ \t]+/) {
            r=st; sub(/^forbid[ \t]+/, "", r); ap=index(r, "->")
            if (ap>0) {
              l=substr(r,1,ap-1); gsub(/[ \t]+/,"",l)
              ri=substr(r,ap+2); gsub(/[ \t]+/,"",ri)
              if (!(l in nidx)) { nidx[l]=ncnt; ncnt++ }
              if (!(ri in nidx)) { nidx[ri]=ncnt; ncnt++ }
              forb_e[l SUBSEP ri]=1
            }
          }
        }
      } else if (line !~ /\}/) {
        in_topo=1
      }
      continue
    }
    if (line ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]*$/) {
      pnode=line; sub(/^node[ \t]*\([ \t]*/, "", pnode); sub(/[ \t]*\)[ \t]*$/, "", pnode)
      continue
    }
    if (line ~ /^node[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*\)[ \t]+/) {
      pnode=line; sub(/^node[ \t]*\([ \t]*/, "", pnode); sub(/[ \t]*\).*$/, "", pnode)
      sub(/^node[ \t]*\([^)]*\)[ \t]+/, "", line)
    }
    if (line ~ /^(effect[ \t]*\([^)]*\)[ \t]+)?fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
      nm=line; sub(/^(effect[ \t]*\([^)]*\)[ \t]+)?fn[ \t]+/, "", nm); sub(/[ \t]*\(.*$/, "", nm)
      cur_fn=nm; fdef[nm]=1; fbody[nm]=line
      if (pnode != "") { fnode[nm]=pnode; pnode="" }
    } else if (cur_fn != "") {
      fbody[cur_fn] = fbody[cur_fn] " " line
    }
  }
  close(f)
  if (ncnt > 8) {
    print "OVERFLOW " ncnt
    exit 0
  }
  # Build fn->fn call edges (direct + HOF callbacks)
  for (nm in fdef) {
    b=fbody[nm]; p=find_body_eq(b); if (p==0) continue
    r=substr(b, p+1)
    while (match(r, /[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/)) {
      id=substr(r, RSTART, RLENGTH); sub(/[ \t]*\($/, "", id)
      if ((id in fdef) && id != nm && !((nm SUBSEP id) in seen_e)) {
        seen_e[nm SUBSEP id]=1
        fcal[nm] = (fcal[nm] == "" ? id : fcal[nm] "," id)
      }
      r=substr(r, RSTART+RLENGTH)
    }
    r=substr(b, p+1)
    while (match(r, /(iterate|fold|map|filter|reduce)[ \t]*\([ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*,/)) {
      id=substr(r, RSTART, RLENGTH); sub(/^[^\(]*\([ \t]*/, "", id); sub(/[ \t]*,$/, "", id)
      if ((id in fdef) && id != nm && !((nm SUBSEP id) in seen_e)) {
        seen_e[nm SUBSEP id]=1
        fcal[nm] = (fcal[nm] == "" ? id : fcal[nm] "," id)
      }
      r=substr(r, RSTART+RLENGTH)
    }
  }
  # Collapse fn->fn graph through unannotated helpers into node->node call edges
  for (nm in fnode) {
    n1=fnode[nm]; delete vis; delete q; qh=1; qt=0; vis[nm]=1
    if (fcal[nm] != "") {
      cn=split(fcal[nm], ca, ",")
      for (ci=1; ci<=cn; ci++) if (!(ca[ci] in vis)) { vis[ca[ci]]=1; q[++qt]=ca[ci] }
    }
    while (qh <= qt) {
      c=q[qh++]
      if (c in fnode) {
        n2=fnode[c]
        if (n1 != n2) call_e[n1 SUBSEP n2]=1
        continue
      }
      if (fcal[c] != "") {
        cn=split(fcal[c], ca, ",")
        for (ci=1; ci<=cn; ci++) if (!(ca[ci] in vis)) { vis[ca[ci]]=1; q[++qt]=ca[ci] }
      }
    }
  }
  call_lo=0; call_hi=0; allow_lo=0; allow_hi=0; forb_lo=0; forb_hi=0
  for (k in call_e) {
    split(k, parts, SUBSEP); i=nidx[parts[1]]; j=nidx[parts[2]]
    if (i < 4) call_lo += add_bit(0, i*8 + j, cset)
    else call_hi += add_bit(1, (i-4)*8 + j, cset)
  }
  for (k in allow_e) {
    split(k, parts, SUBSEP); i=nidx[parts[1]]; j=nidx[parts[2]]
    if (i < 4) allow_lo += add_bit(0, i*8 + j, aset)
    else allow_hi += add_bit(1, (i-4)*8 + j, aset)
  }
  for (k in forb_e) {
    split(k, parts, SUBSEP); i=nidx[parts[1]]; j=nidx[parts[2]]
    if (i < 4) forb_lo += add_bit(0, i*8 + j, fset)
    else forb_hi += add_bit(1, (i-4)*8 + j, fset)
  }
  printf "%d %d %d %d %d %d %d\n", call_lo, call_hi, allow_lo, allow_hi, forb_lo, forb_hi, ncnt
}')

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
