#!/bin/sh
# Pillar 5 Navigation Tool: Compact Deterministic GS Program Map.
# Zero Node.js, zero Python, zero libc runtime. Pure POSIX sh + awk.
# Rejects symlinks (O_NOFOLLOW hygiene) before reading any file.
#
# Usage:
#   scripts/gs-map.sh --selftest
#   scripts/gs-map.sh <file-or-dir> [--json]

set -eu

usage() {
  echo "Usage: $0 [--selftest | <file-or-dir> [--json]]" >&2
}

if [ "$#" -lt 1 ]; then
  usage
  exit 2
fi

if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
  usage
  exit 0
fi

run_selftest() {
  sh -n "$0"
  _td="$(mktemp -d "${TMPDIR:-/tmp}/gs-map-self-XXXXXX")"
  trap 'rm -rf "$_td"' EXIT HUP INT TERM
  printf 'import std/bits\nrecord Frame {\n  a: int;\n};\nlaw frame_nonneg(a: int) = a >= 0;\neffect(stdin, stdout) fn entry(x: int) -> int = x;\n' > "$_td/sample.gs"
  _txt="$("$0" "$_td/sample.gs")"
  case "$_txt" in
    *"std/bits"*"Frame"*"frame_nonneg"*"entry"*) ;;
    *) echo "GS_MAP_SELFTEST=FAIL reason=text_missing_symbols got=$_txt" >&2; exit 1 ;;
  esac
  _js="$("$0" "$_td/sample.gs" --json)"
  case "$_js" in
    *'"imports":["std/bits"]'*'"name":"Frame"'*'"name":"entry"'*'"effects":"stdin,stdout"'*) ;;
    *) echo "GS_MAP_SELFTEST=FAIL reason=json_mismatch got=$_js" >&2; exit 1 ;;
  esac
  if "$0" "$_td/missing.gs" >/dev/null 2>&1; then
    echo "GS_MAP_SELFTEST=FAIL reason=missing_did_not_fail" >&2
    exit 1
  fi
  ln -s "$_td/sample.gs" "$_td/link.gs"
  if "$0" "$_td/link.gs" >/dev/null 2>&1; then
    echo "GS_MAP_SELFTEST=FAIL reason=symlink_did_not_fail" >&2
    exit 1
  fi
  printf 'GS_MAP_SELFTEST=PASS text=OK json=OK missing=FAIL_CLOSED symlink=REJECTED\n'
  exit 0
}

if [ "$1" = "--selftest" ]; then
  run_selftest
fi

TARGET="$1"
shift 1
FORMAT="text"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) FORMAT="json"; shift ;;
    *) echo "GS_MAP=FAIL reason=unknown_option opt=$1" >&2; exit 2 ;;
  esac
done

if [ -L "$TARGET" ]; then
  echo "GS_MAP=FAIL reason=symlink_rejected path=$TARGET" >&2
  exit 1
fi
if [ ! -e "$TARGET" ]; then
  echo "GS_MAP=FAIL reason=missing_path path=$TARGET" >&2
  exit 1
fi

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

_jesc() {
  _s=$1
  _out=""
  while :; do
    case "$_s" in
      *'\'*) _out="$_out${_s%%\\*}\\\\"; _s=${_s#*\\};;
      *) _out="$_out$_s"; break;;
    esac
  done
  _s=$_out
  _out=""
  while :; do
    case "$_s" in
      *'"'*) _out="$_out${_s%%\"*}\\\""; _s=${_s#*\"};;
      *) _out="$_out$_s"; break;;
    esac
  done
  printf '%s' "$_out"
}

map_file() {
  _file="$1"
  _w="$(mktemp -d "${TMPDIR:-/tmp}/gs-map-f-XXXXXX")"
  _imps="$_w/imps"
  _types="$_w/types"
  _hooks="$_w/hooks"
  _fns="$_w/fns"
  _bodies="$_w/bodies"
  : > "$_imps"; : > "$_types"; : > "$_hooks"; : > "$_fns"; : > "$_bodies"
  _imp_n=0; _type_n=0; _hook_n=0; _fn_n=0
  _nr=0; _last_ne=0; _pending_eff=""
  _cur_fn=""; _cur_start=0; _cur_eff=""; _cur_body=""
  _fn_names=" "

  _flush_fn() {
    if [ -n "$_cur_fn" ]; then
      printf '%s\t%d\t%d\t%s\n' "$_cur_fn" "$_cur_start" "$1" "$_cur_eff" >> "$_fns"
      printf '%s\t%s\n' "$_cur_fn" "$_cur_body" >> "$_bodies"
      _cur_fn=""
      _cur_body=""
    fi
  }

  while IFS= read -r _raw || [ -n "$_raw" ]; do
    _nr=$((_nr + 1))
    _raw=${_raw%%//*}
    _t=$(_trim "$_raw")
    [ -n "$_t" ] || continue
    _last_ne=$_nr

    case "$_t" in
      "import "*|"import	"*)
        _spec=${_t#import}
        _spec=$(_trim "$_spec")
        _spec=${_spec%%;*}
        _spec=$(_trim "$_spec")
        case "$_spec" in '"'*'"') _spec=${_spec#\"}; _spec=${_spec%\"};; "'"*"'") _spec=${_spec#\'}; _spec=${_spec%\'};; esac
        if [ -n "$_spec" ]; then
          _imp_n=$((_imp_n + 1))
          printf '%s\n' "$_spec" >> "$_imps"
        fi
        continue
        ;;
      "record "*|"record	"*|"view "*|"view	"*|"enum "*|"enum	"*)
        _kind=${_t%%[ 	]*}
        _name=${_t#"$_kind"}
        _name=$(_trim "$_name")
        _name=${_name%%[ 	\{(:]*}
        case "$_name" in
          [A-Za-z_]*)
            case "$_name" in
              *[!A-Za-z0-9_]*) ;;
              *)
                _type_n=$((_type_n + 1))
                printf '%s\t%s\t%d\n' "$_kind" "$_name" "$_nr" >> "$_types"
                continue
                ;;
            esac
            ;;
        esac
        ;;
      "law "*|"law	"*|"topology "*|"topology	"*|"machine "*|"machine	"*)
        _kind=${_t%%[ 	]*}
        _name=${_t#"$_kind"}
        _name=$(_trim "$_name")
        _name=${_name%%[ 	\{(:=]*}
        case "$_name" in
          [A-Za-z_]*)
            case "$_name" in
              *[!A-Za-z0-9_]*) ;;
              *)
                _hook_n=$((_hook_n + 1))
                printf '%s\t%s\t%d\n' "$_kind" "$_name" "$_nr" >> "$_hooks"
                continue
                ;;
            esac
            ;;
        esac
        ;;
      "effect("*|"effect "*|"effect	"*)
        case "$_t" in
          *')')
            _e=${_t#effect}
            _e=$(_trim "$_e")
            _e=${_e#\(}
            _e=${_e%\)}
            _pending_eff=""; _oifs="$IFS"; IFS=$(printf ' \t'); for _ep in $_e; do _pending_eff="${_pending_eff}${_ep}"; done; IFS="$_oifs"
            continue
            ;;
          *') fn '*|*') fn	'*|*')	fn '*|*')	fn	'*)
            _e=${_t#effect}
            _e=$(_trim "$_e")
            _e=${_e#\(}
            _e=${_e%%\)*}
            _et=""; _oifs="$IFS"; IFS=$(printf ' \t'); for _ep in $_e; do _et="${_et}${_ep}"; done; IFS="$_oifs"; _e="$_et"
            _rest=${_t#*\)}; _rest=$(_trim "$_rest")
            _rest=${_rest#fn}; _rest=$(_trim "$_rest")
            _name=${_rest%%[ 	\(]*}
            case "$_name" in
              [A-Za-z_]*)
                case "$_name" in
                  *[!A-Za-z0-9_]*) ;;
                  *)
                    _flush_fn $((_nr - 1))
                    _fn_n=$((_fn_n + 1))
                    _cur_fn="$_name"; _cur_start="$_nr"
                    _cur_eff="${_e:-pure}"; _pending_eff=""
                    _cur_body="$_t"
                    _fn_names="$_fn_names$_name "
                    continue
                    ;;
                esac
                ;;
            esac
            ;;
        esac
        ;;
      "fn "*|"fn	"*)
        _rest=${_t#fn}; _rest=$(_trim "$_rest")
        _name=${_rest%%[ 	\(]*}
        case "$_name" in
          [A-Za-z_]*)
            case "$_name" in
              *[!A-Za-z0-9_]*) ;;
              *)
                _flush_fn $((_nr - 1))
                _fn_n=$((_fn_n + 1))
                _cur_fn="$_name"; _cur_start="$_nr"
                _cur_eff="${_pending_eff:-pure}"; _pending_eff=""
                _cur_body="$_t"
                _fn_names="$_fn_names$_name "
                continue
                ;;
            esac
            ;;
        esac
        ;;
    esac

    if [ -n "$_cur_fn" ]; then
      _cur_body="$_cur_body $_t"
    fi
  done < "$_file"

  if [ "$_last_ne" -gt 0 ]; then
    _flush_fn "$_last_ne"
  else
    _flush_fn "$_nr"
  fi

  # Count distinct direct intra-file calls per function body
  _calls_file="$_w/calls"
  : > "$_calls_file"
  while IFS='	' read -r _fn _body; do
    case "$_body" in
      *=*) _rest=${_body#*=};;
      *) _rest=$_body;;
    esac
    _cnt=0
    _seen=" "
    _toks=""; _r="$_rest"; while :; do case "$_r" in *\(*) _pre="${_r%%\(*}"; _r="${_r#*\(}"; _p2="${_pre%"${_pre##*[![:space:]]}"}"; _id="${_p2##*[!A-Za-z0-9_]}"; case "$_id" in [A-Za-z_]*) _toks="${_toks}${_id}(
" ;; esac ;; *) break ;; esac; done; _toks=$(printf '%b' "$_toks")
    if [ -n "$_toks" ]; then
      while IFS= read -r _tk; do
        _tk=${_tk%\(}
        _tk=$(_trim "$_tk")
        [ "$_tk" = "$_fn" ] && continue
        case "$_fn_names" in
          *" $_tk "*)
            case "$_seen" in
              *" $_tk "*) ;;
              *) _seen="$_seen$_tk "; _cnt=$((_cnt + 1));;
            esac
            ;;
        esac
      done <<EOF
$_toks
EOF
    fi
    printf '%d\n' "$_cnt" >> "$_calls_file"
  done < "$_bodies"

  if [ "$FORMAT" = "json" ]; then
    printf '{"file":"%s","lines":%d,"imports":[' "$(_jesc "$_file")" "$_nr"
    _i=0
    while IFS= read -r _imp; do
      [ "$_i" -gt 0 ] && printf ','
      printf '"%s"' "$(_jesc "$_imp")"
      _i=$((_i + 1))
    done < "$_imps"
    printf '],"types":['
    _i=0
    while IFS='	' read -r _k _nm _ln; do
      [ "$_i" -gt 0 ] && printf ','
      printf '{"kind":"%s","name":"%s","line":%d}' "$(_jesc "$_k")" "$(_jesc "$_nm")" "$_ln"
      _i=$((_i + 1))
    done < "$_types"
    printf '],"hooks":['
    _i=0
    while IFS='	' read -r _k _nm _ln; do
      [ "$_i" -gt 0 ] && printf ','
      printf '{"kind":"%s","name":"%s","line":%d}' "$(_jesc "$_k")" "$(_jesc "$_nm")" "$_ln"
      _i=$((_i + 1))
    done < "$_hooks"
    printf '],"functions":['
    _i=0
    exec 3<"$_calls_file"
    while IFS='	' read -r _nm _st _en _ef; do
      IFS= read -r _cc <&3 || _cc=0
      [ "$_i" -gt 0 ] && printf ','
      printf '{"name":"%s","start":%d,"end":%d,"effects":"%s","calls":%d}' "$(_jesc "$_nm")" "$_st" "$_en" "$(_jesc "$_ef")" "$_cc"
      _i=$((_i + 1))
    done < "$_fns"
    exec 3<&-
    printf ']}\n'
  else
    printf 'FILE %s (%d lines) imports=%d types=%d hooks=%d fns=%d\n' "$_file" "$_nr" "$_imp_n" "$_type_n" "$_hook_n" "$_fn_n"
    if [ "$_imp_n" -gt 0 ]; then
      printf '  IMPORTS:'
      while IFS= read -r _imp; do printf ' %s' "$_imp"; done < "$_imps"
      printf '\n'
    fi
    while IFS='	' read -r _k _nm _ln; do
      printf '  TYPE %-6s %s L%d\n' "$_k" "$_nm" "$_ln"
    done < "$_types"
    while IFS='	' read -r _k _nm _ln; do
      printf '  HOOK %-8s %s L%d\n' "$_k" "$_nm" "$_ln"
    done < "$_hooks"
    exec 3<"$_calls_file"
    while IFS='	' read -r _nm _st _en _ef; do
      IFS= read -r _cc <&3 || _cc=0
      printf '  FN   %-32s L%d-%d eff=%s calls=%d\n' "$_nm" "$_st" "$_en" "$_ef" "$_cc"
    done < "$_fns"
    exec 3<&-
  fi
  rm -rf "$_w"
}

if [ -f "$TARGET" ]; then
  map_file "$TARGET"
  exit 0
fi

if [ -d "$TARGET" ]; then
  _list="$(mktemp "${TMPDIR:-/tmp}/gs-map-list-XXXXXX")"
  trap 'rm -f "$_list"' EXIT HUP INT TERM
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
  _walk_gs "$TARGET" 4 | sort > "$_list"
  if [ "$FORMAT" = "json" ]; then
    printf '['
    _first=1
    while IFS= read -r _f; do
      [ -n "$_f" ] || continue
      [ -L "$_f" ] && continue
      if [ "$_first" = "0" ]; then printf ','; fi
      _first=0
      _nl=$(printf '\n_'); _nl=${_nl%_}; _mf_out=$(map_file "$_f"); while [ "$_mf_out" != "${_mf_out#*$_nl}" ]; do _mf_out="${_mf_out%%$_nl*}${_mf_out#*$_nl}"; done; printf '%s' "$_mf_out"
    done < "$_list"
    printf ']\n'
  else
    while IFS= read -r _f; do
      [ -n "$_f" ] || continue
      [ -L "$_f" ] && continue
      map_file "$_f"
    done < "$_list"
  fi
  exit 0
fi

echo "GS_MAP=FAIL reason=unsupported_path path=$TARGET" >&2
exit 1
