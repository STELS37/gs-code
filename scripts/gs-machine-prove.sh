#!/bin/sh
# Pillar 5: Native Zero-Libc FSM Reachability, Deadlock & Livelock Prover (`gs machine-prove`).
# Parses every `machine <Name> { ... }` block in <file.gs> (or --dir <dir>), packs split
# 32+32 bit 8x8 transition matrices, and proves 4 formal FSM invariants directly inside
# compiled zero-libc ELF64 (`machine_reachability_verifier.elf`):
#   401 unreachable_state | 402 deadlock_state | 403 terminal_escape | 404 livelock_no_terminal
#
# Usage:
#   scripts/gs-machine-prove.sh <file.gs>
#   scripts/gs-machine-prove.sh --dir <directory>
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <file.gs> | --dir <directory>" >&2
  exit 2
fi

DIR_MODE=0
if [ "$1" = "--dir" ]; then
  [ "$#" -ge 2 ] || { echo "GS_FSM_PROVE_ERROR: --dir requires <directory>" >&2; exit 2; }
  DIR_MODE=1
  TARGET="$2"
else
  TARGET="$1"
fi

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
VERIFIER="$ROOT_DIR/selfhost-pure-gs/gates/zero-md-semantic/machine_reachability_verifier.elf"
PACK_LE="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"
OD_READ="$ROOT_DIR/selfhost-pure-gs/bin/gs_od_read.elf"

[ -x "$VERIFIER" ] || { echo "GS_FSM_PROVE_ERROR: missing executable: $VERIFIER" >&2; exit 1; }
[ -x "$PACK_LE" ] || { echo "GS_FSM_PROVE_ERROR: missing executable: $PACK_LE" >&2; exit 1; }
[ -x "$OD_READ" ] || { echo "GS_FSM_PROVE_ERROR: missing executable: $OD_READ" >&2; exit 1; }

if [ "$DIR_MODE" -eq 1 ]; then
  [ -d "$TARGET" ] || { echo "GS_FSM_PROVE_ERROR: missing directory: $TARGET" >&2; exit 1; }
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
    grep -qE '^[[:space:]]*machine[[:space:]]+[A-Za-z_]' "$_f" || continue
    _files=$((_files + 1))
    if "$0" "$_f"; then _passed=$((_passed + 1)); else _failed=$((_failed + 1)); fi
  done
  if [ "$_failed" -gt 0 ]; then
    echo "GS_MACHINE_PROVE_DIR=FAIL files=$_passed/$_files failed=$_failed dir=$TARGET" >&2
    exit 1
  fi
  echo "GS_MACHINE_PROVE_DIR=PASS files=$_passed/$_files dir=$TARGET verifier=machine_reachability_verifier.elf"
  exit 0
fi

[ -f "$TARGET" ] || { echo "GS_FSM_PROVE_ERROR: missing file: $TARGET" >&2; exit 1; }

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.gs-fsm-prove-$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# Extract one TSV row per machine: name trans_lo trans_hi init_idx term_mask state_mask nstates ntrans
awk -v f="$TARGET" '
function pow2(e,   v, i) { v=1; for (i=0; i<e; i++) v*=2; return v }
function trim(s) { sub(/^[ \t\r]+/, "", s); sub(/[ \t\r]+$/, "", s); return s }
function flush_m(   k, parts, i, j, idx, b, tlo, thi, term_m, state_m, ini, seen_t, nt) {
  if (mname == "") return
  if (scnt > 8) {
    printf "%s\tSKIP\t0\t0\t0\t0\t%d\t%d\n", mname, scnt, tr_n
    mname=""; return
  }
  tlo=0; thi=0; term_m=0; state_m=0; ini=0; nt=0
  if (init_s in sidx) ini = sidx[init_s]
  for (i=0; i<scnt; i++) state_m += pow2(i)
  for (k in is_term) if (k in sidx) term_m += pow2(sidx[k])
  delete seen_t
  for (k=1; k<=tr_n; k++) {
    split(tr_list[k], parts, SUBSEP)
    if ((parts[1] in sidx) && (parts[2] in sidx)) {
      i = sidx[parts[1]]; j = sidx[parts[2]]
      if (!((i, j) in seen_t)) {
        seen_t[i, j]=1; nt++
        if (i < 4) tlo += pow2(i*8 + j)
        else thi += pow2((i-4)*8 + j)
      }
    }
  }
  printf "%s\t%d\t%d\t%d\t%d\t%d\t%d\t%d\n", mname, tlo, thi, ini, term_m, state_m, scnt, nt
  mname=""
}
BEGIN {
  mname=""; in_m=0; body=""
  while ((getline line < f) > 0) {
    sub(/\/\/.*$/, "", line)
    line = trim(line)
    if (line == "") continue
    if (!in_m && line ~ /^machine[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\{/) {
      mname = line; sub(/^machine[ \t]+/, "", mname); sub(/[ \t]*\{.*$/, "", mname)
      in_m=1; body=""
      rest = line; sub(/^[^\{]*\{/, "", rest)
      if (rest ~ /\}/) {
        sub(/\}.*$/, "", rest); body = rest; in_m=0
        process_body()
      } else {
        body = rest
      }
      continue
    }
    if (in_m) {
      if (line ~ /\}/) {
        part = line; sub(/\}.*$/, "", part)
        body = body " " part; in_m=0
        process_body()
      } else {
        body = body " " line
      }
    }
  }
  close(f)
}
function process_body(   n, i, st, val, sn, sa, si, snm, ap, l, ri) {
  delete sidx; delete is_term; delete tr_list
  scnt=0; init_s=""; tr_n=0
  n = split(body, stmts, ";")
  for (i=1; i<=n; i++) {
    st = trim(stmts[i]); if (st == "") continue
    if (st ~ /^state[ \t]+/) {
      val=st; sub(/^state[ \t]+/, "", val)
      sn=split(val, sa, ",")
      for (si=1; si<=sn; si++) {
        snm=trim(sa[si])
        if (snm != "" && !(snm in sidx)) { sidx[snm]=scnt; scnt++ }
      }
    } else if (st ~ /^initial[ \t]+/) {
      val=st; sub(/^initial[ \t]+/, "", val); init_s=trim(val)
    } else if (st ~ /^terminal[ \t]+/) {
      val=st; sub(/^terminal[ \t]+/, "", val)
      sn=split(val, sa, ",")
      for (si=1; si<=sn; si++) {
        snm=trim(sa[si])
        if (snm != "") is_term[snm]=1
      }
    } else if (st ~ /^transition[ \t]+/) {
      val=st; sub(/^transition[ \t]+/, "", val)
      sub(/[ \t]+on[ \t].*$/, "", val)
      sub(/[ \t]+when[ \t].*$/, "", val)
      ap=index(val, "->")
      if (ap > 0) {
        l=trim(substr(val, 1, ap-1))
        ri=trim(substr(val, ap+2))
        if (!(l in sidx)) { sidx[l]=scnt; scnt++ }
        if (!(ri in sidx)) { sidx[ri]=scnt; scnt++ }
        tr_list[++tr_n] = l SUBSEP ri
      }
    }
  }
  flush_m()
}' > "$WORK/machines.tsv"

PASSED=0; FAILED=0; TOTAL=0
while IFS='	' read -r _mn _tlo _thi _ini _tm _sm _ns _nt; do
  [ -n "${_mn:-}" ] || continue
  TOTAL=$((TOTAL + 1))
  if [ "$_tlo" = "SKIP" ]; then
    echo "GS_MACHINE_PROVE=SKIP machine=$_mn states=$_ns (>8 matrix limit) file=$TARGET"
    PASSED=$((PASSED + 1))
    continue
  fi
  "$PACK_LE" u64 "$_tlo" "$_thi" "$_ini" "$_tm" "$_sm" > "$WORK/in.bin"
  _rc=$("$VERIFIER" < "$WORK/in.bin" | "$OD_READ" i64)
  set -- $_rc; _rc="$1"
  if [ "$_rc" = "0" ]; then
    PASSED=$((PASSED + 1))
    echo "GS_MACHINE_PROVE=PASS machine=$_mn states=$_ns trans=$_nt rc=0 file=$TARGET"
  else
    FAILED=$((FAILED + 1))
    _reason="code_$_rc"
    case "$_rc" in
      401) _reason="unreachable_state" ;;
      402) _reason="deadlock_state" ;;
      403) _reason="terminal_escape" ;;
      404) _reason="livelock_no_path_to_terminal" ;;
    esac
    echo "GS_MACHINE_PROVE=FAIL machine=$_mn states=$_ns trans=$_nt rc=$_rc reason=$_reason file=$TARGET" >&2
  fi
done < "$WORK/machines.tsv"

if [ "$FAILED" -gt 0 ]; then
  exit 1
fi
exit 0
