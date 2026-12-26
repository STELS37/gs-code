#!/bin/sh
# Pillar 5: Zero-MD Whole-Program X-Ray (`gs xray`) & Bidirectional Blast-Radius (`gs impact`).
# Pure POSIX sh + zero-libc pure-GS ELF64 (0 awk, 0 Node, 0 Python, 0 new .c, 0 /tmp).
#
# Usage:
#   scripts/gs-xray.sh map <entry.gs> [--json]
#   scripts/gs-xray.sh impact <entry.gs> <fn_name> [--json]
#   scripts/gs-xray.sh audit <dir|file.gs> [--json]
set -eu

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 map <entry.gs> [--json] | impact <entry.gs> <fn_name> [--json] | audit <dir|file.gs> [--json]" >&2
  exit 2
fi

MODE="$1"
ENTRY="$2"
shift 2

TARGET_FN=""
JSON=0

if [ "$MODE" = "impact" ]; then
  [ "$#" -ge 1 ] || { echo "GS_XRAY_ERROR: impact requires <fn_name>" >&2; exit 2; }
  TARGET_FN="$1"
  shift 1
elif [ "$MODE" != "map" ] && [ "$MODE" != "audit" ]; then
  echo "GS_XRAY_ERROR: unknown mode: $MODE (expected map, impact, or audit)" >&2
  exit 2
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) JSON=1; shift ;;
    *) echo "GS_XRAY_ERROR: unknown option: $1" >&2; exit 2 ;;
  esac
done

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)

if [ "$MODE" = "audit" ]; then
  [ -e "$ENTRY" ] || { echo "GS_XRAY_ERROR: missing path: $ENTRY" >&2; exit 1; }
  if [ -d "$ENTRY" ]; then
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
    FILES_AUDIT=$(_walk_gs "$ENTRY" 3 | LC_ALL=C sort)
  else
    FILES_AUDIT="$ENTRY"
  fi
  XRAY_AUDIT_ELF="$SCRIPT_DIR/pure-gs/gs_xray_audit.elf"
  [ -x "$XRAY_AUDIT_ELF" ] || { echo "GS_XRAY_ERROR: missing $XRAY_AUDIT_ELF" >&2; exit 1; }
  _old_ifs=$IFS
  IFS='
'
  set -f
  # shellcheck disable=SC2086
  set -- $FILES_AUDIT
  set +f
  IFS=$_old_ifs
  exec "$XRAY_AUDIT_ELF" "$JSON" "$@"
fi

[ -f "$ENTRY" ] || { echo "GS_XRAY_ERROR: missing file: $ENTRY" >&2; exit 1; }

XRAY_MAP_ELF="$SCRIPT_DIR/pure-gs/gs_xray_map.elf"
[ -x "$XRAY_MAP_ELF" ] || { echo "GS_XRAY_ERROR: missing $XRAY_MAP_ELF" >&2; exit 1; }

FILES=""
if [ -x "$SCRIPT_DIR/gs-build.sh" ]; then
  DEPS=$("$SCRIPT_DIR/gs-build.sh" --list-deps "$ENTRY" 2>/dev/null || true)
  if [ -n "$DEPS" ]; then
    FILES="$DEPS
$ENTRY"
  else
    FILES="$ENTRY"
  fi
else
  FILES="$ENTRY"
fi

TFN="$TARGET_FN"
[ -n "$TFN" ] || TFN="-"

_old_ifs=$IFS
IFS='
'
set -f
# shellcheck disable=SC2086
set -- $FILES
set +f
IFS=$_old_ifs
exec "$XRAY_MAP_ELF" "$MODE" "$JSON" "$ENTRY" "$TFN" "$@"
