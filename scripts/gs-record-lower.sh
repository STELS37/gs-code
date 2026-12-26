#!/bin/sh
# Zero-cost record / view / bitfield lowering pass for GS Code (Pillar 1).
# Backed by deterministic pure-GS zero-libc ELF64: scripts/pure-gs/gs_record_lower.elf
#
# Usage:
#   scripts/gs-record-lower.sh <input.gs> <output.gs> [--schema <dep.gs> ...]
#   scripts/gs-record-lower.sh --check <input.gs> [--schema <dep.gs> ...]
set -eu

MODE="0"
IN_FILE=""
OUT_FILE=""
SCHEMAS=""
NL="
"

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 [--check <in.gs> | <in.gs> <out.gs>] [--schema <dep.gs> ...]" >&2
  exit 2
fi

if [ "$1" = "--check" ]; then
  MODE="1"
  IN_FILE="$2"
  shift 2
else
  IN_FILE="$1"
  OUT_FILE="$2"
  shift 2
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --schema)
      [ "$#" -ge 2 ] || { echo "GS_RECORD_ERROR: --schema requires a path" >&2; exit 2; }
      if [ -n "$SCHEMAS" ]; then
        SCHEMAS="${SCHEMAS}${NL}$2"
      else
        SCHEMAS="$2"
      fi
      shift 2
      ;;
    *)
      echo "GS_RECORD_ERROR: unknown option: $1" >&2
      exit 2
      ;;
  esac
done

[ -f "$IN_FILE" ] || { echo "GS_RECORD_ERROR: missing input file: $IN_FILE" >&2; exit 1; }

# Fast path: if no record/view declarations in input or schemas AND no `::` in input, copy verbatim.
if [ "$MODE" = "0" ] && [ -z "$SCHEMAS" ]; then
  _hrec=0; _t=$(printf '\t'); while IFS= read -r _rl || [ -n "$_rl" ]; do _rt="${_rl#${_rl%%[![:space:]]*}}"; case "$_rt" in "record "[A-Za-z_]*|"record${_t}"[A-Za-z_]*|"view "[A-Za-z_]*|"view${_t}"[A-Za-z_]*|*"::"*) _hrec=1; break ;; esac; done < "$IN_FILE"
  if [ "$_hrec" -eq 0 ]; then
    cp "$IN_FILE" "$OUT_FILE"
    exit 0
  fi
fi

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ELF="$SCRIPT_DIR/pure-gs/gs_record_lower.elf"
[ -x "$ELF" ] || { echo "GS_RECORD_ERROR: missing $ELF" >&2; exit 1; }

if [ -n "$SCHEMAS" ]; then
  _old_ifs=$IFS
  IFS='
'
  set -f
  # shellcheck disable=SC2086
  set -- $SCHEMAS
  set +f
  IFS=$_old_ifs
else
  set --
fi

if [ -n "$OUT_FILE" ]; then
  "$ELF" "$MODE" "$IN_FILE" "$@" > "$OUT_FILE"
else
  exec "$ELF" "$MODE" "$IN_FILE" "$@"
fi
