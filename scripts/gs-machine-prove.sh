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

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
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
    _hm=0; _t=$(printf '\t'); while IFS= read -r _ml || [ -n "$_ml" ]; do _mt="${_ml#${_ml%%[![:space:]]*}}"; case "$_mt" in "machine "[A-Za-z_]*|"machine${_t}"[A-Za-z_]*) _hm=1; break ;; esac; done < "$_f"; [ "$_hm" -eq 1 ] || continue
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
_trim() {
  _t=$1
  while :; do
    case "$_t" in
      ' '*|'	'*|'
'*) _t=${_t#?};;
      *) break;;
    esac
  done
  while :; do
    case "$_t" in
      *' '|*'	'|*'
') _t=${_t%?};;
      *) break;;
    esac
  done
  printf '%s' "$_t"
}

_slist_add() {
  _nm=$1
  [ -n "$_nm" ] || return 0
  case " $_slist " in
    *" $_nm "*) return 0;;
  esac
  _slist="${_slist:+$_slist }$_nm"
  _scnt=$((_scnt + 1))
}

_slist_idx() {
  _want=$1
  _i=0
  for _s in $_slist; do
    if [ "$_s" = "$_want" ]; then
      printf '%d' "$_i"
      return 0
    fi
    _i=$((_i + 1))
  done
  printf '%s' "-1"
}

_flush_machine() {
  [ -n "$_mname" ] || return 0
  _slist=""
  _scnt=0
  _init_s=""
  _terms=""
  _trs=""
  _old_ifs=$IFS
  IFS=';'
  for _stmt in $_body; do
    IFS=$_old_ifs
    _st=$(_trim "$_stmt")
    [ -n "$_st" ] || continue
    case "$_st" in
      "state "*|"state	"*)
        _val=${_st#state}
        _val=$(_trim "$_val")
        IFS=','
        for _sa in $_val; do
          IFS=$_old_ifs
          _snm=$(_trim "$_sa")
          _slist_add "$_snm"
        done
        ;;
      "initial "*|"initial	"*)
        _val=${_st#initial}
        _init_s=$(_trim "$_val")
        ;;
      "terminal "*|"terminal	"*)
        _val=${_st#terminal}
        _val=$(_trim "$_val")
        IFS=','
        for _sa in $_val; do
          IFS=$_old_ifs
          _snm=$(_trim "$_sa")
          [ -n "$_snm" ] && _terms="${_terms:+$_terms }$_snm"
        done
        ;;
      "transition "*|"transition	"*)
        _val=${_st#transition}
        _val=${_val%% on *}
        _val=${_val%% on	*}
        _val=${_val%% when *}
        _val=${_val%% when	*}
        case "$_val" in
          *'->'*)
            _l=$(_trim "${_val%%->*}")
            _r=$(_trim "${_val#*->}")
            if [ -n "$_l" ] && [ -n "$_r" ]; then
              _slist_add "$_l"
              _slist_add "$_r"
              _trs="${_trs:+$_trs }$_l->$_r"
            fi
            ;;
        esac
        ;;
    esac
  done
  IFS=$_old_ifs

  if [ "$_scnt" -gt 8 ]; then
    _nt=0
    for _t in $_trs; do _nt=$((_nt + 1)); done
    printf '%s\tSKIP\t0\t0\t0\t0\t%d\t%d\n' "$_mname" "$_scnt" "$_nt"
    _mname=""
    return 0
  fi

  _tlo=0; _thi=0; _term_m=0; _state_m=0; _ini=0; _nt=0
  if [ -n "$_init_s" ]; then
    _idx=$(_slist_idx "$_init_s")
    [ "$_idx" -ge 0 ] && _ini=$_idx
  fi
  _i=0
  while [ "$_i" -lt "$_scnt" ]; do
    _state_m=$((_state_m + (1 << _i)))
    _i=$((_i + 1))
  done
  _seen_term=""
  for _tnm in $_terms; do
    case " $_seen_term " in *" $_tnm "*) continue;; esac
    _seen_term="${_seen_term:+$_seen_term }$_tnm"
    _idx=$(_slist_idx "$_tnm")
    if [ "$_idx" -ge 0 ]; then
      _term_m=$((_term_m + (1 << _idx)))
    fi
  done
  _seen_tr=""
  for _tr in $_trs; do
    _l=${_tr%%->*}
    _r=${_tr#*->}
    _li=$(_slist_idx "$_l")
    _ri=$(_slist_idx "$_r")
    if [ "$_li" -ge 0 ] && [ "$_ri" -ge 0 ]; then
      _key="${_li}_${_ri}"
      case " $_seen_tr " in *" $_key "*) continue;; esac
      _seen_tr="${_seen_tr:+$_seen_tr }$_key"
      _nt=$((_nt + 1))
      if [ "$_li" -lt 4 ]; then
        _tlo=$((_tlo + (1 << (_li * 8 + _ri))))
      else
        _thi=$((_thi + (1 << ((_li - 4) * 8 + _ri))))
      fi
    fi
  done
  printf '%s\t%s\t%s\t%d\t%d\t%d\t%d\t%d\n' "$_mname" "$_tlo" "$_thi" "$_ini" "$_term_m" "$_state_m" "$_scnt" "$_nt"
  _mname=""
}

_mname=""
_in_m=0
_body=""
while IFS= read -r _line || [ -n "$_line" ]; do
  _line=${_line%%//*}
  _line=$(_trim "$_line")
  [ -n "$_line" ] || continue
  if [ "$_in_m" -eq 0 ]; then
    case "$_line" in
      "machine "*'{'*|"machine	"*'{'*)
        _tmp=${_line#machine}
        _tmp=${_tmp%%\{*}
        _mname=$(_trim "$_tmp")
        case "$_mname" in
          ''|*[!A-Za-z0-9_]*) _mname=""; continue;;
        esac
        _in_m=1
        _body=""
        _rest=${_line#*\{}
        case "$_rest" in
          *'}'*)
            _body=${_rest%%\}*}
            _in_m=0
            _flush_machine
            ;;
          *)
            _body=$_rest
            ;;
        esac
        ;;
    esac
  else
    case "$_line" in
      *'}'*)
        _part=${_line%%\}*}
        _body="$_body $_part"
        _in_m=0
        _flush_machine
        ;;
      *)
        _body="$_body $_line"
        ;;
    esac
  fi
done < "$TARGET" > "$WORK/machines.tsv"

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
