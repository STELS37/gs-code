#!/bin/sh
# Pillar 5 Navigation Tool: Bidirectional Blast-Radius Analyzer for GS symbols.
# Zero Node.js, zero Python, zero libc runtime. Pure POSIX sh + compiled pure-GS ELF64.
# Rejects symlinks (O_NOFOLLOW hygiene) before reading any file.
#
# Returns:
#   - line range (start..end)
#   - direct callers and callees
#   - declared and transitive effect(...) envelope
#   - attached law hooks referencing <symbol>
#
# Usage:
#   scripts/gs-impact.sh --selftest
#   scripts/gs-impact.sh <file.gs> <symbol> [--json]

set -eu

usage() {
  echo "Usage: $0 [--selftest | <file.gs> <symbol> [--json]]" >&2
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
  _td="$(mktemp -d "${TMPDIR:-/tmp}/gs-impact-self-XXXXXX")"
  trap 'rm -rf "$_td"' EXIT HUP INT TERM
  cat_src="$_td/sample.gs"
  printf 'effect(stdin) fn leaf(x: int) -> int = x + 1;\neffect(stdin) fn mid(x: int) -> int = leaf(x) * 2;\neffect(stdin, stdout) fn top(x: int) -> int = mid(x) + leaf(x);\nlaw leaf_pos(x: int) = leaf(x) >= 1;\n' > "$cat_src"
  _txt="$("$0" "$cat_src" leaf)"
  case "$_txt" in
    *"EFF_TRANSITIVE: stdin"*"CALLERS: mid top"*"CALLEES: (none)"*"LAWS: leaf_pos"*) ;;
    *) echo "GS_IMPACT_SELFTEST=FAIL reason=text_mismatch got=$_txt" >&2; exit 1 ;;
  esac
  _js="$("$0" "$cat_src" mid --json)"
  case "$_js" in
    *'"symbol":"mid"'*'"transitive_effects":"stdin"'*'"callers":["top"]'*'"callees":["leaf"]'*) ;;
    *) echo "GS_IMPACT_SELFTEST=FAIL reason=json_mismatch got=$_js" >&2; exit 1 ;;
  esac
  if "$0" "$cat_src" nonexistent >/dev/null 2>&1; then
    echo "GS_IMPACT_SELFTEST=FAIL reason=missing_symbol_did_not_fail" >&2
    exit 1
  fi
  ln -s "$cat_src" "$_td/link.gs"
  if "$0" "$_td/link.gs" leaf >/dev/null 2>&1; then
    echo "GS_IMPACT_SELFTEST=FAIL reason=symlink_did_not_fail" >&2
    exit 1
  fi
  printf 'GS_IMPACT_SELFTEST=PASS callers=OK callees=OK laws=OK effects=OK json=OK missing=FAIL_CLOSED symlink=REJECTED\n'
  exit 0
}

if [ "$1" = "--selftest" ]; then
  run_selftest
fi

if [ "$#" -lt 2 ]; then
  usage
  exit 2
fi

FILE="$1"
SYMBOL="$2"
shift 2
FORMAT="text"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) FORMAT="json"; shift ;;
    *) echo "GS_IMPACT=FAIL reason=unknown_option opt=$1" >&2; exit 2 ;;
  esac
done

if [ -L "$FILE" ]; then
  echo "GS_IMPACT=FAIL reason=symlink_rejected path=$FILE" >&2
  exit 1
fi
if [ ! -f "$FILE" ]; then
  echo "GS_IMPACT=FAIL reason=missing_file path=$FILE" >&2
  exit 1
fi


SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
IMPACT_ELF="$SCRIPT_DIR/pure-gs/gs_impact.elf"
if [ ! -x "$IMPACT_ELF" ]; then
  echo "GS_IMPACT=FAIL reason=missing_elf path=$IMPACT_ELF" >&2
  exit 1
fi
if [ "$FORMAT" = "json" ]; then
  exec "$IMPACT_ELF" "$FILE" "$SYMBOL" --json
else
  exec "$IMPACT_ELF" "$FILE" "$SYMBOL"
fi
