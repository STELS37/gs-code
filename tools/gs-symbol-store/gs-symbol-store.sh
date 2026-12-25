#!/bin/sh
# Pure-POSIX content-addressed symbol store CLI for monolithic .gs files
# (0 libc runtime, 0 Node, 0 Python, 0 awk, 0 perl, 0 ruby)
#
# Subcommands:
#   index <file.gs|dir> [--out <index.tsv>]
#   query <file.gs> <fn_name|--list> [--raw|--stats|--deps-only|--json|--sha256]
#   patch <file.gs> <fn_name> <replacement_file|-> [--expect-sha256 <hex>] [--expect-file-sha256 <hex>] [--dry-run] [--backup]
set -eu

TOOL_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
KERNEL_ELF="$TOOL_DIR/gs_symbol_store_kernel.elf"

usage() {
  cat << 'USAGE'
Usage:
  gs-symbol-store.sh index <file.gs|dir> [--out <index.tsv>]
  gs-symbol-store.sh query <file.gs> <fn_name|--list> [--raw|--stats|--deps-only|--json|--sha256]
  gs-symbol-store.sh patch <file.gs> <fn_name> <replacement_file|-> [--expect-sha256 <hex>] [--expect-file-sha256 <hex>] [--dry-run] [--backup]
USAGE
}

json_escape() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr '\n' ' ' | sed -e 's/[[:space:]]*$//'
}

sha256_file() {
  sha256sum "$1" | cut -d' ' -f1
}

validate_sym() {
  case "$1" in
    ''|*[!A-Za-z0-9_]*)
      echo "GS_SYMBOL_STORE=FAIL (invalid symbol name: $1)" >&2
      return 2
      ;;
  esac
}

find_fn_range() {
  _f="$1"
  _name="$2"
  _matches="$(grep -nE "^fn ${_name}[[:space:]]*\(" "$_f" | cut -d: -f1 || true)"
  if [ -z "$_matches" ]; then
    return 1
  fi
  _count="$(printf '%s\n' "$_matches" | wc -l | tr -d ' ')"
  if [ "$_count" -gt 1 ]; then
    echo "GS_SYMBOL_STORE=FAIL (ambiguous symbol '${_name}': $_count definitions in $_f)" >&2
    return 2
  fi
  _start="$_matches"
  _rel_end="$(sed -n "${_start},\$p" "$_f" | grep -nE ';[[:space:]]*(//.*)?$' | sed -n '1p' | cut -d: -f1 || true)"
  if [ -z "$_rel_end" ]; then
    echo "GS_SYMBOL_STORE=FAIL (unterminated function '${_name}' starting at line $_start)" >&2
    return 2
  fi
  _end=$((_start + _rel_end - 1))
  printf '%s %s\n' "$_start" "$_end"
}

fn_signature_line() {
  _f="$1"
  _s="$2"
  _e="$3"
  sed -n "${_s},${_e}p" "$_f" | sed -n '1p' | sed -e 's/[[:space:]]*=.*$//' -e 's/[[:space:]]*$//'
}

index_one_file() {
  _f="$1"
  _fsha="$(sha256_file "$_f")"
  _total="$(wc -l < "$_f" | tr -d ' ')"
  grep -nE '^fn [A-Za-z_][A-Za-z0-9_]*[[:space:]]*\(' "$_f" | while IFS= read -r _row; do
    _start="${_row%%:*}"
    _rest="${_row#*:}"
    _name="$(printf '%s\n' "$_rest" | sed -E 's/^fn ([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*\(.*/\1/')"
    _rel_end="$(sed -n "${_start},${_total}p" "$_f" | grep -nE ';[[:space:]]*(//.*)?$' | sed -n '1p' | cut -d: -f1 || true)"
    [ -n "$_rel_end" ] || continue
    _end=$((_start + _rel_end - 1))
    _ssha="$(sed -n "${_start},${_end}p" "$_f" | sha256sum | cut -d' ' -f1)"
    _sig="$(fn_signature_line "$_f" "$_start" "$_end")"
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$_f" "$_fsha" "$_name" "$_start" "$_end" "$_ssha" "$_sig"
  done
}

cmd_index() {
  if [ "$#" -lt 1 ]; then
    usage >&2
    exit 2
  fi
  _target="$1"
  shift
  _out=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --out) _out="${2:-}"; shift 2 ;;
      *) echo "GS_SYMBOL_STORE=FAIL (unknown option: $1)" >&2; exit 2 ;;
    esac
  done
  _emit() {
    printf 'file\tfile_sha256\tsymbol\tstart_line\tend_line\tsymbol_sha256\tsignature\n'
    if [ -f "$_target" ]; then
      index_one_file "$_target"
    elif [ -d "$_target" ]; then
      find "$_target" -type f -name '*.gs' | sort | while IFS= read -r _gsf; do
        index_one_file "$_gsf"
      done
    else
      echo "GS_SYMBOL_STORE=FAIL (target not found: $_target)" >&2
      exit 1
    fi
  }
  if [ -n "$_out" ]; then
    _tmp="$(mktemp "${_out}.XXXXXX")"
    _emit > "$_tmp"
    mv -f "$_tmp" "$_out"
    _rows=$(( $(wc -l < "$_out" | tr -d ' ') - 1 ))
    echo "GS_SYMBOL_INDEX=PASS out=$_out rows=$_rows"
  else
    _emit
  fi
}

cmd_query() {
  if [ "$#" -lt 2 ]; then
    usage >&2
    exit 2
  fi
  _file="$1"
  _sym="$2"
  shift 2
  _mode="full"
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --raw) _mode="raw"; shift ;;
      --stats) _mode="stats"; shift ;;
      --deps-only) _mode="deps"; shift ;;
      --json) _mode="json"; shift ;;
      --sha256) _mode="sha256"; shift ;;
      *) echo "GS_SYMBOL_STORE=FAIL (unknown option: $1)" >&2; exit 2 ;;
    esac
  done
  [ -f "$_file" ] || { echo "GS_SYMBOL_STORE=FAIL (file not found: $_file)" >&2; exit 1; }
  if [ "$_sym" = "--list" ]; then
    index_one_file "$_file" | cut -f3,4,5,6
    return 0
  fi
  validate_sym "$_sym"
  _range="$(find_fn_range "$_file" "$_sym")" || {
    echo "GS_SYMBOL_STORE=FAIL (symbol not found: $_sym in $_file)" >&2
    exit 1
  }
  _start="${_range%% *}"
  _end="${_range##* }"
  _fsha="$(sha256_file "$_file")"
  _ssha="$(sed -n "${_start},${_end}p" "$_file" | sha256sum | cut -d' ' -f1)"
  _sig="$(fn_signature_line "$_file" "$_start" "$_end")"
  _fbytes="$(wc -c < "$_file" | tr -d ' ')"
  _sbytes="$(sed -n "${_start},${_end}p" "$_file" | wc -c | tr -d ' ')"
  _kbytes=0
  if [ -x "$KERNEL_ELF" ]; then
    _kbytes="$(wc -c < "$KERNEL_ELF" | tr -d ' ')"
  fi
  _tmpq="$(mktemp -d "${TMPDIR:-/tmp}/gs-sym-q.XXXXXX")"
  _tfile="$_tmpq/target.gs"
  _dfile="$_tmpq/deps.gs"
  _deffile="$_tmpq/defined.txt"
  sed -n "${_start},${_end}p" "$_file" > "$_tfile"
  : > "$_dfile"
  _dcnt=0
  if [ "$_mode" = "stats" ] || [ "$_mode" = "deps" ] || [ "$_mode" = "full" ]; then
    grep -nE '^fn [A-Za-z_][A-Za-z0-9_]*[[:space:]]*\(' "$_file" \
      | sed -E 's/^([0-9]+):fn ([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*\(.*/\2/' \
      | sort -u > "$_deffile"
    _calls="$(grep -oE '[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\(' "$_tfile" \
      | sed -E 's/[[:space:]]*\($//' \
      | sort -u || true)"
    for _cand in $_calls; do
      [ "$_cand" = "$_sym" ] && continue
      case "$_cand" in
        let|if|else|in|fn|requires|ensures|match|return|int|ints|bool|text) continue ;;
      esac
      if grep -qxF "$_cand" "$_deffile"; then
        if _dr="$(find_fn_range "$_file" "$_cand" 2>/dev/null)"; then
          _ds="${_dr%% *}"
          _de="${_dr##* }"
          fn_signature_line "$_file" "$_ds" "$_de" >> "$_dfile"
          _dcnt=$((_dcnt + 1))
        fi
      fi
    done
  fi
  _dbytes="$(wc -c < "$_dfile" | tr -d ' ')"
  _qbytes=$((_sbytes + _dbytes))
  _saved=$((_fbytes - _qbytes))
  [ "$_saved" -lt 0 ] && _saved=0
  if [ "$_fbytes" -gt 0 ]; then
    _tenths=$(( (_saved * 1000) / _fbytes ))
    _spct="$((_tenths / 10)).$((_tenths % 10))"
  else
    _spct="0.0"
  fi
  case "$_mode" in
    raw)
      cat "$_tfile"
      ;;
    sha256)
      printf '%s\t%s\t%s\t%s-%s\n' "$_ssha" "$_fsha" "$_sym" "$_start" "$_end"
      ;;
    stats)
      echo "GS_QUERY=PASS file=$_file symbol=$_sym lines=${_start}-${_end} file_bytes=$_fbytes target_bytes=$_sbytes symbol_bytes=$_sbytes deps_bytes=$_dbytes query_bytes=$_qbytes saved_bytes=$_saved savings_pct=${_spct}% deps=$_dcnt file_sha256=$_fsha symbol_sha256=$_ssha kernel_elf_bytes=$_kbytes"
      ;;
    json)
      printf '{"ok":true,"file":"%s","symbol":"%s","start_line":%s,"end_line":%s,"file_bytes":%s,"symbol_bytes":%s,"file_sha256":"%s","symbol_sha256":"%s","signature":"%s","zero_libc":true,"kernel_elf_bytes":%s}\n' \
        "$(json_escape "$_file")" "$_sym" "$_start" "$_end" "$_fbytes" "$_sbytes" "$_fsha" "$_ssha" "$(json_escape "$_sig")" "$_kbytes"
      ;;
    deps)
      if [ "$_dcnt" -gt 0 ]; then
        cat "$_dfile"
      else
        echo "$_sig"
      fi
      ;;
    full)
      echo "// === SYMBOL: ${_sym} (${_file}:${_start}-${_end}) sha256=${_ssha} file_sha256=${_fsha} ==="
      echo "// STATS file_bytes=$_fbytes target_bytes=$_sbytes deps_bytes=$_dbytes query_bytes=$_qbytes saved_bytes=$_saved savings_pct=${_spct}% deps=$_dcnt kernel_elf_bytes=$_kbytes"
      if [ "$_dcnt" -gt 0 ]; then
        echo "// DEPS_SIGNATURES"
        cat "$_dfile"
      fi
      echo "// TARGET_START"
      cat "$_tfile"
      echo "// TARGET_END"
      ;;
  esac
  rm -rf "$_tmpq"
}

cmd_patch() {
  if [ "$#" -lt 3 ]; then
    usage >&2
    exit 2
  fi
  _file="$1"
  _sym="$2"
  _repl="$3"
  shift 3
  _dry=0
  _backup=0
  _exp_sym=""
  _exp_file=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --dry-run) _dry=1; shift ;;
      --backup) _backup=1; shift ;;
      --expect-sha256) _exp_sym="${2:-}"; shift 2 ;;
      --expect-file-sha256) _exp_file="${2:-}"; shift 2 ;;
      *) echo "GS_SYMBOL_STORE=FAIL (unknown option: $1)" >&2; exit 2 ;;
    esac
  done
  [ -f "$_file" ] || { echo "GS_SYMBOL_STORE=FAIL (file not found: $_file)" >&2; exit 1; }
  validate_sym "$_sym"
  _range="$(find_fn_range "$_file" "$_sym")" || {
    echo "GS_SYMBOL_STORE=FAIL (symbol not found: $_sym in $_file)" >&2
    exit 1
  }
  _start="${_range%% *}"
  _end="${_range##* }"
  _fsha_before="$(sha256_file "$_file")"
  _ssha_before="$(sed -n "${_start},${_end}p" "$_file" | sha256sum | cut -d' ' -f1)"

  if [ -n "$_exp_file" ] && [ "$_fsha_before" != "$_exp_file" ]; then
    echo "GS_PATCH=REJECT reason=file_sha256_mismatch expected=$_exp_file actual=$_fsha_before file=$_file" >&2
    exit 3
  fi
  if [ -n "$_exp_sym" ] && [ "$_ssha_before" != "$_exp_sym" ]; then
    echo "GS_PATCH=REJECT reason=symbol_sha256_mismatch symbol=$_sym expected=$_exp_sym actual=$_ssha_before file=$_file" >&2
    exit 3
  fi

  _tmpd="$(mktemp -d "${TMPDIR:-/tmp}/gs-sym-patch.XXXXXX")"
  _stage=""
  trap 'rm -rf "$_tmpd"; [ -n "$_stage" ] && [ -f "$_stage" ] && rm -f "$_stage" || true' EXIT HUP INT TERM

  _rfile="$_tmpd/repl.gs"
  if [ "$_repl" = "-" ]; then
    cat > "$_rfile"
  else
    [ -f "$_repl" ] || { echo "GS_PATCH=FAIL (replacement not found: $_repl)" >&2; exit 1; }
    cp "$_repl" "$_rfile"
  fi
  if ! grep -qE "^fn ${_sym}[[:space:]]*\(" "$_rfile"; then
    echo "GS_PATCH=FAIL (replacement does not define fn ${_sym}(...))" >&2
    exit 1
  fi
  if ! tail -n 5 "$_rfile" | grep -qE ';[[:space:]]*(//.*)?$'; then
    echo "GS_PATCH=FAIL (replacement for fn ${_sym} does not end with ';')" >&2
    exit 1
  fi

  if [ "$_dry" -eq 1 ]; then
    echo "GS_PATCH=DRY_RUN file=$_file symbol=$_sym lines=${_start}-${_end} symbol_sha_before=$_ssha_before file_sha_before=$_fsha_before"
    return 0
  fi

  _fdir="$(dirname -- "$_file")"
  _stage="$(mktemp "$_fdir/.gs-sym-patch.XXXXXX")"
  if [ "$_start" -gt 1 ]; then
    _pre=$((_start - 1))
    sed -n "1,${_pre}p" "$_file" > "$_stage"
  else
    : > "$_stage"
  fi
  cat "$_rfile" >> "$_stage"
  _total="$(wc -l < "$_file" | tr -d ' ')"
  if [ "$_end" -lt "$_total" ]; then
    _post=$((_end + 1))
    sed -n "${_post},\$p" "$_file" >> "$_stage"
  fi
  chmod --reference="$_file" "$_stage" 2>/dev/null || chmod 644 "$_stage"
  if [ "$_backup" -eq 1 ]; then
    cp -p "$_file" "${_file}.bak"
  fi
  mv -f "$_stage" "$_file"
  _stage=""
  _fsha_after="$(sha256_file "$_file")"
  _new_range="$(find_fn_range "$_file" "$_sym")"
  _ns="${_new_range%% *}"
  _ne="${_new_range##* }"
  _ssha_after="$(sed -n "${_ns},${_ne}p" "$_file" | sha256sum | cut -d' ' -f1)"
  echo "GS_PATCH=PASS file=$_file symbol=$_sym lines=${_ns}-${_ne} symbol_sha_before=$_ssha_before symbol_sha_after=$_ssha_after file_sha_before=$_fsha_before file_sha_after=$_fsha_after"
}

if [ "$#" -lt 1 ]; then
  usage
  exit 0
fi
SUB="$1"
shift
case "$SUB" in
  index) cmd_index "$@" ;;
  query) cmd_query "$@" ;;
  patch) cmd_patch "$@" ;;
  help|-h|--help) usage ;;
  *) echo "GS_SYMBOL_STORE=FAIL (unknown subcommand: $SUB)" >&2; usage >&2; exit 2 ;;
esac
