#!/bin/sh
# Pure-POSIX symbol-level context extractor for monolithic .gs files
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Delegates to tools/gs-symbol-store/gs-symbol-store.sh and auto-attaches
# first-class Pillar 5 `law` + `witness` blocks bound to the queried symbol.
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
STORE="$SCRIPT_DIR/../tools/gs-symbol-store/gs-symbol-store.sh"

attach_bound_laws() {
  _f="$1"
  _s="$2"
  [ -f "$_f" ] || return 0
  _in_law=0
  _law_buf=""
  _matched=0
  _printed_hdr=0
  while IFS= read -r _line || [ -n "$_line" ]; do
    case "$_line" in
      "law "*"{"*)
        _in_law=1
        _matched=0
        _law_buf="$_line"
        ;;
      *)
        if [ "$_in_law" -eq 1 ]; then
          _law_buf="${_law_buf}
${_line}"
          case "$_line" in
            *"binds:"*"${_s};"*|*"binds:"*"${_s},"*|*"binds:"*"${_s} "*|*"binds: ${_s}"*)
              _matched=1
              ;;
          esac
          case "$_line" in
            "}"*)
              if [ "$_matched" -eq 1 ]; then
                if [ "$_printed_hdr" -eq 0 ]; then
                  printf '\n// === BOUND LAWS & WITNESSES (%s) ===\n' "$_s"
                  _printed_hdr=1
                fi
                printf '%s\n' "$_law_buf"
              fi
              _in_law=0
              _matched=0
              _law_buf=""
              ;;
          esac
        fi
        ;;
    esac
  done < "$_f"
}

if [ "${1:-}" = "--index" ]; then
  shift
  exec "$STORE" index "$@"
fi

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <file.gs> <fn_name|--list> [--raw|--stats|--deps-only|--json|--sha256|--no-laws|--context]" >&2
  exit 2
fi

SKIP_LAWS=0
DO_CONTEXT=0
RAW_OR_SPECIAL=0
_pos=0
for _arg in "$@"; do
  case "$_arg" in
    --no-laws) SKIP_LAWS=1 ;;
    --context) DO_CONTEXT=1 ;;
    --raw|--stats|--deps-only|--json|--sha256|--list) RAW_OR_SPECIAL=1 ;;
  esac
  _pos=$((_pos + 1))
done

_file="$1"
_sym="$2"
if [ "$_sym" = "--list" ]; then
  RAW_OR_SPECIAL=1
fi

if [ "$DO_CONTEXT" -eq 1 ]; then
  "$STORE" query "$_file" "$_sym"
  if [ "$SKIP_LAWS" -eq 0 ]; then
    attach_bound_laws "$_file" "$_sym"
  fi
  echo ""
  exec "$SCRIPT_DIR/gs-xray.sh" impact "$_file" "$_sym"
fi

if [ "$RAW_OR_SPECIAL" -eq 1 ]; then
  exec "$STORE" query "$@"
fi

"$STORE" query "$_file" "$_sym"
if [ "$SKIP_LAWS" -eq 0 ]; then
  attach_bound_laws "$_file" "$_sym"
fi
